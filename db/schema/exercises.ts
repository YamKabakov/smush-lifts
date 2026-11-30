import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Exercises she adds herself. The ~870 library exercises are not in the
 * database: they ship with the app (lib/library/exercises.json) and are
 * referred to by their library id. Everything that points at an exercise
 * stores a text `exercise_id` that is either a library id or one of these.
 */
export const customExercises = sqliteTable("custom_exercises", {
  /** "custom-" + random, so it can never collide with a library id. */
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** What a set records — see `Kind` in lib/exercises.ts. */
  kind: text("kind").notNull(),
  /** One muscle group key from lib/exercises.ts, for filtering. */
  muscle: text("muscle"),
  equipment: text("equipment"),
  notes: text("notes"),
  createdAt: integer("created_at").notNull(),
  /** Hidden from pickers but kept, because old workouts still use it. */
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
});
