import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { routineExercises, routines, sets, workoutExercises, workouts } from "@/db/schema";
import { getExercise, type Exercise } from "./exercises";
import { saved } from "./store";

export type SetRow = typeof sets.$inferSelect;
export type SetType = "normal" | "warmup" | "drop" | "failure";
export type SetValues = Pick<SetRow, "weight" | "reps" | "seconds" | "distance">;

export type WorkoutExerciseView = typeof workoutExercises.$inferSelect & {
  exercise: Exercise;
  sets: SetRow[];
  /** Her done sets for this exercise from the last finished workout before
   *  this one, in order — shown as "previous" and used as placeholders. */
  previous: SetRow[];
};

export type WorkoutView = typeof workouts.$inferSelect & { exercises: WorkoutExerciseView[] };

/* ------------------------------------------------------------------ reads */

export function activeWorkout() {
  return db.select().from(workouts).where(isNull(workouts.endedAt)).orderBy(desc(workouts.startedAt)).get() ?? null;
}

export function getWorkout(id: number): WorkoutView | null {
  const workout = db.select().from(workouts).where(eq(workouts.id, id)).get();
  if (!workout) return null;
  const items = db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, id))
    .orderBy(asc(workoutExercises.position))
    .all();
  const allSets = items.length
    ? db
        .select()
        .from(sets)
        .where(inArray(sets.workoutExerciseId, items.map((i) => i.id)))
        .orderBy(asc(sets.position))
        .all()
    : [];
  return {
    ...workout,
    exercises: items.map((item) => ({
      ...item,
      exercise: getExercise(item.exerciseId),
      sets: allSets.filter((s) => s.workoutExerciseId === item.id),
      previous: previousSets(item.exerciseId, workout.startedAt),
    })),
  };
}

/** The set from last time that set `index` of today compares to. */
export function previousFor(previous: SetRow[], current: SetRow[], index: number): SetRow | null {
  // Warm-ups line up with warm-ups, working sets with working sets: her
  // 2nd working set today compares to her 2nd working set last time.
  const warm = (s: SetRow) => s.type === "warmup";
  const mine = current[index];
  const nth = current.slice(0, index).filter((s) => warm(s) === warm(mine)).length;
  return previous.filter((s) => warm(s) === warm(mine))[nth] ?? null;
}

/** Done sets of the most recent finished workout before `before` that
 *  included this exercise. */
export function previousSets(exerciseId: string, before: number): SetRow[] {
  const last = db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(
      and(eq(workoutExercises.exerciseId, exerciseId), isNotNull(workouts.endedAt), lt(workouts.startedAt, before)),
    )
    .orderBy(desc(workouts.startedAt), asc(workoutExercises.position))
    .get();
  if (!last) return [];
  return db
    .select()
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, last.id), eq(sets.done, true)))
    .orderBy(asc(sets.position))
    .all();
}

/** Exercises she has logged, most recently used first. */
export function recentExerciseIds(limit = 12): string[] {
  const rows = db
    .select({ exerciseId: workoutExercises.exerciseId, startedAt: workouts.startedAt })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .orderBy(desc(workouts.startedAt))
    .all();
  return [...new Set(rows.map((r) => r.exerciseId))].slice(0, limit);
}

export type WorkoutSummary = typeof workouts.$inferSelect & {
  exercises: { name: string; sets: number }[];
  setCount: number;
  volume: number;
};

/** Finished workouts, newest first, with what the history list shows. */
export function listWorkouts(): WorkoutSummary[] {
  const rows = db.select().from(workouts).where(isNotNull(workouts.endedAt)).orderBy(desc(workouts.startedAt)).all();
  if (!rows.length) return [];
  const items = db
    .select()
    .from(workoutExercises)
    .where(inArray(workoutExercises.workoutId, rows.map((r) => r.id)))
    .orderBy(asc(workoutExercises.position))
    .all();
  const allSets = items.length
    ? db.select().from(sets).where(inArray(sets.workoutExerciseId, items.map((i) => i.id))).all()
    : [];
  return rows.map((workout) => {
    const mine = items.filter((i) => i.workoutId === workout.id);
    const exercises = mine.map((item) => {
      const exercise = getExercise(item.exerciseId);
      const done = allSets.filter((s) => s.workoutExerciseId === item.id && s.done);
      return { name: exercise.name, kind: exercise.kind, sets: done };
    });
    return {
      ...workout,
      exercises: exercises.map((e) => ({ name: e.name, sets: e.sets.length })),
      setCount: exercises.reduce((n, e) => n + e.sets.length, 0),
      volume: exercises.reduce((v, e) => v + (e.kind === "weight" ? volumeOf(e.sets) : 0), 0),
    };
  });
}

/** lbs moved: weight × reps over working sets (warm-ups don't count). */
export function volumeOf(rows: SetRow[]) {
  return rows
    .filter((s) => s.done && s.type !== "warmup")
    .reduce((v, s) => v + (s.weight ?? 0) * (s.reps ?? 0), 0);
}

/** Workouts finished since Monday 00:00 local time. */
export function workoutsThisWeek(now = new Date()) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return db
    .select({ id: workouts.id, startedAt: workouts.startedAt })
    .from(workouts)
    .where(isNotNull(workouts.endedAt))
    .all()
    .filter((w) => w.startedAt >= monday.getTime()).length;
}

/* ----------------------------------------------------------------- writes */

function defaultName(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Morning workout";
  if (hour < 17) return "Afternoon workout";
  return "Evening workout";
}

/** Starts a workout, or returns the one already in progress. From a routine
 *  it lays out the routine's exercises with its number of empty sets. */
export async function startWorkout(routineId?: number): Promise<number> {
  const running = activeWorkout();
  if (running) return running.id;

  const routine = routineId ? db.select().from(routines).where(eq(routines.id, routineId)).get() : undefined;
  const now = Date.now();
  const { id } = db
    .insert(workouts)
    .values({ name: routine?.name ?? defaultName(), routineId: routine?.id ?? null, startedAt: now })
    .returning({ id: workouts.id })
    .get();

  if (routine) {
    const plan = db
      .select()
      .from(routineExercises)
      .where(eq(routineExercises.routineId, routine.id))
      .orderBy(asc(routineExercises.position))
      .all();
    plan.forEach((step, position) => {
      const item = db
        .insert(workoutExercises)
        .values({ workoutId: id, exerciseId: step.exerciseId, position, superset: step.superset, notes: step.notes })
        .returning({ id: workoutExercises.id })
        .get();
      for (let i = 0; i < Math.max(1, step.sets); i++) {
        db.insert(sets).values({ workoutExerciseId: item.id, position: i, reps: null }).run();
      }
    });
  }
  await saved();
  return id;
}

/** Adds exercises at the end, laid out like last time: the same number of
 *  sets, warm-ups where she had warm-ups (at least one set). */
export async function addExercises(workoutId: number, exerciseIds: string[]) {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) return;
  let position = db.select().from(workoutExercises).where(eq(workoutExercises.workoutId, workoutId)).all().length;
  for (const exerciseId of exerciseIds) {
    const item = db
      .insert(workoutExercises)
      .values({ workoutId, exerciseId, position: position++ })
      .returning({ id: workoutExercises.id })
      .get();
    const last = previousSets(exerciseId, workout.startedAt);
    const layout = last.length ? last.map((s) => (s.type === "warmup" ? "warmup" : "normal")) : ["normal"];
    layout.forEach((type, position) => db.insert(sets).values({ workoutExerciseId: item.id, position, type }).run());
  }
  await saved();
}

export async function removeWorkoutExercise(id: number) {
  const item = db.select().from(workoutExercises).where(eq(workoutExercises.id, id)).get();
  if (!item) return;
  db.delete(workoutExercises).where(eq(workoutExercises.id, id)).run();
  renumber(item.workoutId);
  await saved();
}

/** Swaps an exercise with its neighbour above (-1) or below (+1). */
export async function moveWorkoutExercise(id: number, direction: -1 | 1) {
  const item = db.select().from(workoutExercises).where(eq(workoutExercises.id, id)).get();
  if (!item) return;
  const list = db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, item.workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();
  const index = list.findIndex((i) => i.id === id);
  const other = list[index + direction];
  if (!other) return;
  db.update(workoutExercises).set({ position: other.position }).where(eq(workoutExercises.id, item.id)).run();
  db.update(workoutExercises).set({ position: item.position }).where(eq(workoutExercises.id, other.id)).run();
  await saved();
}

/** Joins this exercise into a superset with the next one, or takes it out. */
export async function toggleSupersetWithNext(id: number) {
  const item = db.select().from(workoutExercises).where(eq(workoutExercises.id, id)).get();
  if (!item) return;
  const list = db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, item.workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();
  const next = list[list.findIndex((i) => i.id === id) + 1];
  if (item.superset !== null) {
    // Leaving: if only one other member would remain, dissolve the group.
    const members = list.filter((i) => i.superset === item.superset);
    const ids = members.length <= 2 ? members.map((m) => m.id) : [id];
    db.update(workoutExercises).set({ superset: null }).where(inArray(workoutExercises.id, ids)).run();
  } else if (next) {
    const group = next.superset ?? Math.max(0, ...list.map((i) => i.superset ?? 0)) + 1;
    db.update(workoutExercises).set({ superset: group }).where(inArray(workoutExercises.id, [id, next.id])).run();
  }
  await saved();
}

export async function setExerciseNotes(id: number, notes: string) {
  db.update(workoutExercises).set({ notes: notes.trim() || null }).where(eq(workoutExercises.id, id)).run();
  await saved();
}

export async function addSet(workoutExerciseId: number) {
  const count = db.select().from(sets).where(eq(sets.workoutExerciseId, workoutExerciseId)).all().length;
  db.insert(sets).values({ workoutExerciseId, position: count }).run();
  await saved();
}

export async function updateSet(id: number, patch: Partial<Omit<SetRow, "id" | "workoutExerciseId">>) {
  db.update(sets).set(patch).where(eq(sets.id, id)).run();
  await saved();
}

export async function deleteSet(id: number) {
  const row = db.select().from(sets).where(eq(sets.id, id)).get();
  if (!row) return;
  db.delete(sets).where(eq(sets.id, id)).run();
  db.select()
    .from(sets)
    .where(eq(sets.workoutExerciseId, row.workoutExerciseId))
    .orderBy(asc(sets.position))
    .all()
    .forEach((s, position) => db.update(sets).set({ position }).where(eq(sets.id, s.id)).run());
  await saved();
}

export async function updateWorkout(
  id: number,
  patch: Partial<Pick<typeof workouts.$inferInsert, "name" | "notes" | "startedAt" | "endedAt" | "yamNote">>,
) {
  db.update(workouts).set(patch).where(eq(workouts.id, id)).run();
  await saved();
}

/**
 * Ends the workout. Sets she never ticked are dropped, and exercises left
 * with no sets go too. A workout with nothing done is not finished — the
 * caller offers to discard it instead.
 */
export async function finishWorkout(id: number): Promise<"finished" | "empty"> {
  const items = db.select().from(workoutExercises).where(eq(workoutExercises.workoutId, id)).all();
  const ids = items.map((i) => i.id);
  const doneCount = ids.length
    ? db.select().from(sets).where(and(inArray(sets.workoutExerciseId, ids), eq(sets.done, true))).all().length
    : 0;
  if (doneCount === 0) return "empty";

  db.delete(sets).where(and(inArray(sets.workoutExerciseId, ids), eq(sets.done, false))).run();
  for (const item of items) {
    const left = db.select().from(sets).where(eq(sets.workoutExerciseId, item.id)).all();
    if (!left.length) db.delete(workoutExercises).where(eq(workoutExercises.id, item.id)).run();
    else left.forEach((s, position) => db.update(sets).set({ position }).where(eq(sets.id, s.id)).run());
  }
  renumber(id);
  db.update(workouts).set({ endedAt: Date.now() }).where(eq(workouts.id, id)).run();
  await saved();
  return "finished";
}

export async function deleteWorkout(id: number) {
  db.delete(workouts).where(eq(workouts.id, id)).run();
  await saved();
}

function renumber(workoutId: number) {
  db.select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all()
    .forEach((item, position) =>
      db.update(workoutExercises).set({ position }).where(and(eq(workoutExercises.id, item.id), ne(workoutExercises.position, position))).run(),
    );
}
