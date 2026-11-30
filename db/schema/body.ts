import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Bodyweight (lbs) and tape measurements (inches), one row per entry. */
export const bodyMetrics = sqliteTable(
  "body_metrics",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** "weight" or a measurement key from lib/body.ts ("waist", "hips"…). */
    kind: text("kind").notNull(),
    value: real("value").notNull(),
    measuredAt: integer("measured_at").notNull(),
  },
  (t) => [index("body_metrics_kind").on(t.kind, t.measuredAt)],
);

/** Progress photos. The image itself is a file in IndexedDB (lib/files.ts),
 *  not in the database, so the database stays small; backups include both. */
export const progressPhotos = sqliteTable("progress_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  takenAt: integer("taken_at").notNull(),
  /** front | side | back */
  pose: text("pose").notNull(),
  file: text("file").notNull(),
});
