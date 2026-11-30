import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { routineExercises, routines, sets, workoutExercises, workouts } from "@/db/schema";
import { getExercise, type Exercise } from "./exercises";
import { saved } from "./store";

export type RoutineExerciseView = typeof routineExercises.$inferSelect & { exercise: Exercise };
export type RoutineView = typeof routines.$inferSelect & { exercises: RoutineExerciseView[] };

export function listRoutines(): RoutineView[] {
  return db
    .select()
    .from(routines)
    .orderBy(asc(routines.position), asc(routines.id))
    .all()
    .map((routine) => ({ ...routine, exercises: stepsOf(routine.id) }));
}

export function getRoutine(id: number): RoutineView | null {
  const routine = db.select().from(routines).where(eq(routines.id, id)).get();
  return routine ? { ...routine, exercises: stepsOf(id) } : null;
}

function stepsOf(routineId: number): RoutineExerciseView[] {
  return db
    .select()
    .from(routineExercises)
    .where(eq(routineExercises.routineId, routineId))
    .orderBy(asc(routineExercises.position))
    .all()
    .map((step) => ({ ...step, exercise: getExercise(step.exerciseId) }));
}

export async function createRoutine(name: string): Promise<number> {
  const position = db.select().from(routines).all().length;
  const { id } = db
    .insert(routines)
    .values({ name: name.trim() || "New routine", position, createdAt: Date.now() })
    .returning({ id: routines.id })
    .get();
  await saved();
  return id;
}

export async function updateRoutine(id: number, patch: { name?: string; notes?: string | null }) {
  db.update(routines).set(patch).where(eq(routines.id, id)).run();
  await saved();
}

export async function deleteRoutine(id: number) {
  db.delete(routines).where(eq(routines.id, id)).run();
  await saved();
}

export async function addRoutineExercises(routineId: number, exerciseIds: string[]) {
  let position = stepsOf(routineId).length;
  for (const exerciseId of exerciseIds) {
    db.insert(routineExercises).values({ routineId, exerciseId, position: position++, sets: 3 }).run();
  }
  await saved();
}

export async function updateRoutineExercise(id: number, patch: { sets?: number; reps?: number | null; notes?: string | null }) {
  db.update(routineExercises).set(patch).where(eq(routineExercises.id, id)).run();
  await saved();
}

export async function removeRoutineExercise(id: number) {
  const step = db.select().from(routineExercises).where(eq(routineExercises.id, id)).get();
  if (!step) return;
  db.delete(routineExercises).where(eq(routineExercises.id, id)).run();
  stepsOf(step.routineId).forEach((s, position) =>
    db.update(routineExercises).set({ position }).where(eq(routineExercises.id, s.id)).run(),
  );
  await saved();
}

export async function moveRoutineExercise(id: number, direction: -1 | 1) {
  const step = db.select().from(routineExercises).where(eq(routineExercises.id, id)).get();
  if (!step) return;
  const list = stepsOf(step.routineId);
  const other = list[list.findIndex((s) => s.id === id) + direction];
  if (!other) return;
  db.update(routineExercises).set({ position: other.position }).where(eq(routineExercises.id, step.id)).run();
  db.update(routineExercises).set({ position: step.position }).where(eq(routineExercises.id, other.id)).run();
  await saved();
}

/** Joins a step into a superset with the next one, or takes it out. */
export async function toggleRoutineSuperset(id: number) {
  const step = db.select().from(routineExercises).where(eq(routineExercises.id, id)).get();
  if (!step) return;
  const list = stepsOf(step.routineId);
  const next = list[list.findIndex((s) => s.id === id) + 1];
  if (step.superset !== null) {
    const members = list.filter((s) => s.superset === step.superset);
    const ids = members.length <= 2 ? members.map((m) => m.id) : [id];
    db.update(routineExercises).set({ superset: null }).where(inArray(routineExercises.id, ids)).run();
  } else if (next) {
    const group = next.superset ?? Math.max(0, ...list.map((s) => s.superset ?? 0)) + 1;
    db.update(routineExercises).set({ superset: group }).where(inArray(routineExercises.id, [id, next.id])).run();
  }
  await saved();
}

/** A copy named "… (copy)", placed right after the original. */
export async function duplicateRoutine(id: number): Promise<number> {
  const routine = getRoutine(id);
  if (!routine) throw new Error("Routine not found");
  const all = listRoutines();
  const { id: copy } = db
    .insert(routines)
    .values({ name: `${routine.name} (copy)`, notes: routine.notes, position: routine.position, createdAt: Date.now() })
    .returning({ id: routines.id })
    .get();
  for (const step of routine.exercises) {
    db.insert(routineExercises)
      .values({
        routineId: copy,
        exerciseId: step.exerciseId,
        position: step.position,
        sets: step.sets,
        reps: step.reps,
        superset: step.superset,
        notes: step.notes,
      })
      .run();
  }
  // Renumber so the copy sits right after the original.
  const order = all.flatMap((r) => (r.id === id ? [r.id, copy] : [r.id]));
  order.forEach((rid, position) => db.update(routines).set({ position }).where(eq(routines.id, rid)).run());
  await saved();
  return copy;
}

/** Moves a routine up (-1) or down (+1) in the list on Home. */
export async function moveRoutine(id: number, direction: -1 | 1) {
  const order = listRoutines().map((r) => r.id);
  const i = order.indexOf(id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j], order[i]];
  order.forEach((rid, position) => db.update(routines).set({ position }).where(eq(routines.id, rid)).run());
  await saved();
}

/** A finished workout becomes a routine: same exercises and supersets, her
 *  number of working sets, and the reps she did most often as the target. */
export async function saveWorkoutAsRoutine(workoutId: number, name: string): Promise<number> {
  const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!workout) throw new Error("Workout not found");
  const items = db
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();

  const position = db.select().from(routines).all().length;
  const { id } = db
    .insert(routines)
    .values({ name: name.trim() || workout.name, position, createdAt: Date.now() })
    .returning({ id: routines.id })
    .get();

  items.forEach((item, index) => {
    const working = db
      .select()
      .from(sets)
      .where(eq(sets.workoutExerciseId, item.id))
      .all()
      .filter((s) => s.type !== "warmup");
    db.insert(routineExercises)
      .values({
        routineId: id,
        exerciseId: item.exerciseId,
        position: index,
        sets: Math.max(1, working.length),
        reps: mostCommon(working.map((s) => s.reps).filter((r): r is number => r !== null)),
        superset: item.superset,
        notes: item.notes,
      })
      .run();
  });
  db.update(workouts).set({ routineId: id }).where(eq(workouts.id, workoutId)).run();
  await saved();
  return id;
}

function mostCommon(values: number[]): number | null {
  if (!values.length) return null;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}
