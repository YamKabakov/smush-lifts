import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Small app-wide values — weekly goal, last backup — one row per key,
 *  the value as JSON. Typed at the edges in lib/settings.ts. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
