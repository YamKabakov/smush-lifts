import { eq } from "drizzle-orm";
import { db } from "@/db";
import { customExercises } from "@/db/schema";
import type { Kind, MuscleGroup } from "./exercises";
import { saved } from "./store";

export async function createCustomExercise(input: {
  name: string;
  kind: Kind;
  muscle: MuscleGroup | null;
  equipment: string | null;
}): Promise<string> {
  const id = `custom-${crypto.randomUUID().slice(0, 8)}`;
  db.insert(customExercises)
    .values({ id, name: input.name.trim(), kind: input.kind, muscle: input.muscle, equipment: input.equipment, createdAt: Date.now() })
    .run();
  await saved();
  return id;
}

export async function updateCustomExercise(
  id: string,
  patch: { name?: string; kind?: Kind; muscle?: MuscleGroup | null; equipment?: string | null },
) {
  db.update(customExercises).set(patch).where(eq(customExercises.id, id)).run();
  await saved();
}

/** Hidden from the library and pickers; old workouts keep showing it. */
export async function archiveCustomExercise(id: string) {
  db.update(customExercises).set({ archived: true }).where(eq(customExercises.id, id)).run();
  await saved();
}
