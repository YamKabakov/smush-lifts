import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** A saved workout plan she starts again and again ("Leg Day A"). */
export const routines = sqliteTable("routines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  notes: text("notes"),
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at").notNull(),
});

export const routineExercises = sqliteTable(
  "routine_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    routineId: integer("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull(),
    position: integer("position").notNull(),
    /** How many sets to lay out when the routine starts. */
    sets: integer("sets").notNull().default(3),
    /** Target reps per set, shown as a hint; null = no target. */
    reps: integer("reps"),
    /** Exercises sharing a number are done back to back. */
    superset: integer("superset"),
    notes: text("notes"),
  },
  (t) => [index("routine_exercises_routine").on(t.routineId)],
);
