import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { saved } from "./store";

/** Every setting, its type and its default. A stored value that no longer
 *  parses falls back to the default rather than breaking a screen. */
const schemas = {
  weeklyGoal: z.number().int().min(1).max(7).default(3),
  lastBackupAt: z.number().nullable().default(null),
  /** Ids of notes from Yam she has already seen (lib/notes.ts). */
  seenNotes: z.array(z.string()).default([]),
};

type Settings = { [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]> };
export type SettingKey = keyof Settings;

export function getSetting<K extends SettingKey>(key: K): Settings[K] {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  const schema = schemas[key];
  if (!row) return schema.parse(undefined) as Settings[K];
  const parsed = schema.safeParse(JSON.parse(row.value));
  return (parsed.success ? parsed.data : schema.parse(undefined)) as Settings[K];
}

export async function setSetting<K extends SettingKey>(key: K, value: Settings[K]) {
  const json = JSON.stringify(schemas[key].parse(value));
  db.insert(settings)
    .values({ key, value: json })
    .onConflictDoUpdate({ target: settings.key, set: { value: json } })
    .run();
  await saved();
}
