import { and, asc, desc, eq, isNotNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { sets, workoutExercises, workouts } from "@/db/schema";
import { MUSCLE_GROUPS, getExercise, groupOf, type Kind, type MuscleGroup } from "./exercises";
import { clock, num } from "./format";
import type { SetRow, WorkoutView } from "./workouts";

/**
 * Everything here is computed from her sets when it's read and never
 * stored, so fixing an old workout can't leave a stale record behind.
 * Warm-ups never count.
 */

/* ---------------------------------------------------------------- records */

export type RecordKind = "weight" | "e1rm" | "reps" | "time" | "distance";
export type Bests = Partial<Record<RecordKind, number>>;
export type PersonalRecord = { kind: RecordKind; value: number; label: string; display: string };

const LABELS: Record<RecordKind, string> = {
  weight: "Heaviest weight",
  e1rm: "Est. 1-rep max",
  reps: "Most reps",
  time: "Longest time",
  distance: "Longest distance",
};

/** Epley's estimate of a one-rep max. Past 12 reps it stops meaning much,
 *  so higher-rep sets don't count toward it. */
export function oneRepMax(weight: number, reps: number) {
  if (reps < 1 || reps > 12 || weight <= 0) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

/** The numbers a set can set a record in, by what the exercise records. */
function measures(kind: Kind, s: Pick<SetRow, "weight" | "reps" | "seconds" | "distance">): Bests {
  switch (kind) {
    case "weight":
      return s.reps ? { weight: s.weight ?? 0, e1rm: oneRepMax(s.weight ?? 0, s.reps) } : {};
    case "bodyweight":
      return s.reps ? { reps: s.reps, ...(s.weight ? { weight: s.weight } : {}) } : {};
    case "assisted":
      return s.reps ? { reps: s.reps } : {};
    case "duration":
      return s.seconds ? { time: s.seconds } : {};
    case "cardio":
      return { ...(s.seconds ? { time: s.seconds } : {}), ...(s.distance ? { distance: s.distance } : {}) };
  }
}

function counts(s: SetRow) {
  return s.done && s.type !== "warmup";
}

export function bestsOf(kind: Kind, rows: SetRow[]): Bests {
  const bests: Bests = {};
  for (const s of rows.filter(counts)) {
    for (const [k, v] of Object.entries(measures(kind, s)) as [RecordKind, number][]) {
      if (v > 0 && v > (bests[k] ?? 0)) bests[k] = v;
    }
  }
  return bests;
}

export function display(kind: RecordKind, value: number) {
  if (kind === "time") return clock(value);
  if (kind === "distance") return `${num(value)} mi`;
  if (kind === "reps") return `${value} reps`;
  return `${num(Math.round(value * 10) / 10)} lbs`;
}

/** Which records this set beats. Nothing counts the first time she does an
 *  exercise: everything would be a record, and that's no fun. */
export function beaten(kind: Kind, set: SetRow, before: Bests): PersonalRecord[] {
  if (!counts(set) || Object.keys(before).length === 0) return [];
  return (Object.entries(measures(kind, set)) as [RecordKind, number][])
    .filter(([k, v]) => v > 0 && before[k] !== undefined && v > before[k]!)
    .map(([k, v]) => ({ kind: k, value: v, label: LABELS[k], display: display(k, v) }));
}

/** Her done sets of an exercise in finished workouts that started before `before`. */
function setsBefore(exerciseId: string, before: number): SetRow[] {
  return db
    .select({ set: sets })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt), lt(workouts.startedAt, before)))
    .all()
    .map((r) => r.set);
}

/** Records a set just ticked in a workout beats: against her history and
 *  the sets she already did earlier in this workout. */
export function recordsForSet(setId: number): { exercise: string; records: PersonalRecord[] } {
  const row = db
    .select({ set: sets, item: workoutExercises, workout: workouts })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(eq(sets.id, setId))
    .get();
  if (!row) return { exercise: "", records: [] };
  const exercise = getExercise(row.item.exerciseId);
  const history = setsBefore(exercise.id, row.workout.startedAt);
  const earlierToday = db
    .select()
    .from(sets)
    .where(eq(sets.workoutExerciseId, row.item.id))
    .all()
    .filter((s) => s.id !== setId);
  const historyBests = bestsOf(exercise.kind, history);
  if (Object.keys(historyBests).length === 0) return { exercise: exercise.name, records: [] };
  const before = mergeBests(historyBests, bestsOf(exercise.kind, earlierToday));
  return { exercise: exercise.name, records: beaten(exercise.kind, row.set, before) };
}

function mergeBests(a: Bests, b: Bests): Bests {
  const out: Bests = { ...a };
  for (const [k, v] of Object.entries(b) as [RecordKind, number][]) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

export type WorkoutRecord = PersonalRecord & { exercise: string; setId: number };

/** The records set in a finished workout, best per exercise and kind, plus
 *  which sets set them (marked with a crown in the summary). */
export function workoutRecords(workout: WorkoutView): WorkoutRecord[] {
  const found = new Map<string, WorkoutRecord>();
  for (const item of workout.exercises) {
    const { kind, name, id } = item.exercise;
    let running = bestsOf(kind, setsBefore(id, workout.startedAt));
    if (Object.keys(running).length === 0) continue;
    for (const set of item.sets) {
      for (const record of beaten(kind, set, running)) {
        found.set(`${item.id}:${record.kind}`, { ...record, exercise: name, setId: set.id });
      }
      running = mergeBests(running, bestsOf(kind, [set]));
    }
  }
  return [...found.values()];
}

/* ----------------------------------------------------- one exercise's story */

export type Session = { workoutId: number; name: string; startedAt: number; sets: SetRow[] };

/** Every finished workout that included this exercise, newest first, with
 *  the sets she did. */
export function exerciseSessions(exerciseId: string): Session[] {
  const rows = db
    .select({ set: sets, item: workoutExercises, workout: workouts })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt), eq(sets.done, true)))
    .orderBy(desc(workouts.startedAt), asc(workoutExercises.position), asc(sets.position))
    .all();
  const sessions = new Map<number, Session>();
  for (const { set, workout } of rows) {
    const session = sessions.get(workout.id) ?? { workoutId: workout.id, name: workout.name, startedAt: workout.startedAt, sets: [] };
    session.sets.push(set);
    sessions.set(workout.id, session);
  }
  return [...sessions.values()];
}

export function exerciseBests(exerciseId: string): { kind: RecordKind; label: string; display: string }[] {
  const { kind } = getExercise(exerciseId);
  const bests = bestsOf(kind, exerciseSessions(exerciseId).flatMap((s) => s.sets));
  return (Object.entries(bests) as [RecordKind, number][]).map(([k, v]) => ({ kind: k, label: LABELS[k], display: display(k, v) }));
}

/** Chart lines for an exercise: one point per session, oldest first. */
export function exerciseSeries(exerciseId: string): { key: RecordKind | "volume"; label: string; points: { at: number; value: number }[] }[] {
  const { kind } = getExercise(exerciseId);
  const sessions = exerciseSessions(exerciseId).reverse();
  const line = (key: RecordKind | "volume", label: string, pick: (s: Session) => number) => ({
    key,
    label,
    points: sessions.map((s) => ({ at: s.startedAt, value: pick(s) })).filter((p) => p.value > 0),
  });
  const best = (k: RecordKind) => (s: Session) => bestsOf(kind, s.sets)[k] ?? 0;
  switch (kind) {
    case "weight":
      return [
        line("e1rm", "Estimated 1-rep max", best("e1rm")),
        line("weight", "Heaviest weight", best("weight")),
        line("volume", "Total weight lifted", (s) => s.sets.filter(counts).reduce((v, x) => v + (x.weight ?? 0) * (x.reps ?? 0), 0)),
      ];
    case "bodyweight":
    case "assisted":
      return [line("reps", "Most reps in a set", best("reps"))];
    case "duration":
      return [line("time", "Longest time", best("time"))];
    case "cardio":
      return [line("distance", "Distance", best("distance")), line("time", "Time", best("time"))];
  }
}

/* --------------------------------------------------------- calendar, streak */

export function dayKey(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Finished workouts by local day: "2026-11-30" → ids. */
export function trainingDays(): Map<string, number[]> {
  const days = new Map<string, number[]>();
  for (const w of db.select({ id: workouts.id, startedAt: workouts.startedAt }).from(workouts).where(isNotNull(workouts.endedAt)).all()) {
    const key = dayKey(w.startedAt);
    days.set(key, [...(days.get(key) ?? []), w.id]);
  }
  return days;
}

export function weekStart(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/**
 * Weeks in a row (Monday to Sunday) she hit her goal. This week counts once
 * it's hit; until then the streak is still alive from last week, so a
 * Monday morning never shows a broken streak.
 */
export function weeklyStreak(goal: number, now = Date.now()): { current: number; best: number; thisWeek: number } {
  const perWeek = new Map<number, number>();
  for (const w of db.select({ startedAt: workouts.startedAt }).from(workouts).where(isNotNull(workouts.endedAt)).all()) {
    const week = weekStart(w.startedAt);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const thisWeek = weekStart(now);
  const hit = (week: number) => (perWeek.get(week) ?? 0) >= goal;
  const previous = (week: number) => weekStart(week - 3 * 24 * 3600 * 1000);

  let current = 0;
  let week = hit(thisWeek) ? thisWeek : previous(thisWeek);
  while (hit(week)) {
    current += 1;
    week = previous(week);
  }

  let best = 0;
  let run = 0;
  const weeks = [...perWeek.keys()].sort((a, b) => a - b);
  let last: number | null = null;
  for (const w of weeks) {
    if (!hit(w)) {
      run = 0;
    } else {
      run = last !== null && previous(w) === last && hit(last) ? run + 1 : 1;
    }
    best = Math.max(best, run);
    last = w;
  }
  return { current, best: Math.max(best, current), thisWeek: perWeek.get(thisWeek) ?? 0 };
}

/** Muscle groups a workout worked, by number of working sets. */
export function musclesWorked(workout: WorkoutView): { group: MuscleGroup; label: string; sets: number }[] {
  const tally = new Map<MuscleGroup, number>();
  for (const item of workout.exercises) {
    const group = item.exercise.primary.map(groupOf).find(Boolean);
    if (!group) continue;
    tally.set(group, (tally.get(group) ?? 0) + item.sets.filter(counts).length);
  }
  return [...tally]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([group, n]) => ({ group, label: MUSCLE_GROUPS[group].label, sets: n }));
}
