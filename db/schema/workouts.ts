import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { routines } from "./routines";

/** One gym session. `endedAt` null means it is in progress — there is at
 *  most one of those, and the app reopens it if she closes the app mid-set. */
export const workouts = sqliteTable(
  "workouts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    routineId: integer("routine_id").references(() => routines.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    notes: text("notes"),
    /** Which note from Yam (lib/notes.ts) the finish screen showed, so it
     *  stays the same when she looks at the workout again. */
    yamNote: text("yam_note"),
  },
  (t) => [index("workouts_ended").on(t.endedAt)],
);

export const workoutExercises = sqliteTable(
  "workout_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    /** A library id or a custom exercise id (see customExercises). */
    exerciseId: text("exercise_id").notNull(),
    position: integer("position").notNull(),
    superset: integer("superset"),
    notes: text("notes"),
  },
  (t) => [index("workout_exercises_workout").on(t.workoutId), index("workout_exercises_exercise").on(t.exerciseId)],
);

/**
 * One set. Which columns are filled depends on the exercise's kind:
 * weight × reps, reps (+ added weight), assistance × reps, seconds, or
 * seconds + distance. Weight is lbs, distance miles.
 */
export const sets = sqliteTable(
  "sets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workoutExerciseId: integer("workout_exercise_id")
      .notNull()
      .references(() => workoutExercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** normal | warmup | drop | failure */
    type: text("type").notNull().default("normal"),
    weight: real("weight"),
    reps: integer("reps"),
    seconds: integer("seconds"),
    distance: real("distance"),
    rpe: real("rpe"),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("sets_workout_exercise").on(t.workoutExerciseId)],
);
