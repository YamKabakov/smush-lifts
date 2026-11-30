import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { customExercises } from "@/db/schema";
import libraryData from "./library/exercises.json";
import { withBase } from "./base-path";

/**
 * What one set of an exercise records:
 *   weight      lbs × reps                (most lifts)
 *   bodyweight  reps, optional added lbs   (push-ups, dips)
 *   assisted    assistance lbs × reps     (assisted pull-up machine)
 *   duration    time                      (plank, stretches)
 *   cardio      time + distance           (treadmill, bike)
 */
export const KINDS = ["weight", "bodyweight", "assisted", "duration", "cardio"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABELS: Record<Kind, string> = {
  weight: "Weight × reps",
  bodyweight: "Bodyweight reps",
  assisted: "Assisted (−lbs × reps)",
  duration: "Time",
  cardio: "Cardio (time + distance)",
};

/** The 17 muscles in the library, grouped into the chips she filters by. */
export const MUSCLE_GROUPS = {
  glutes: { label: "Glutes", muscles: ["glutes", "abductors"] },
  legs: { label: "Legs", muscles: ["quadriceps", "hamstrings", "calves", "adductors"] },
  back: { label: "Back", muscles: ["lats", "middle back", "lower back", "traps"] },
  chest: { label: "Chest", muscles: ["chest"] },
  shoulders: { label: "Shoulders", muscles: ["shoulders", "neck"] },
  arms: { label: "Arms", muscles: ["biceps", "triceps", "forearms"] },
  core: { label: "Core", muscles: ["abdominals"] },
} as const;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;

export const EQUIPMENT_LABELS: Record<string, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  machine: "Machine",
  cable: "Cable",
  "body only": "Bodyweight",
  kettlebells: "Kettlebell",
  bands: "Band",
  "e-z curl bar": "EZ bar",
  "medicine ball": "Medicine ball",
  "exercise ball": "Exercise ball",
  "foam roll": "Foam roller",
  other: "Other",
};

export type Exercise = {
  id: string;
  name: string;
  kind: Kind;
  equipment: string;
  /** Library muscle names (e.g. "quadriceps"). */
  primary: string[];
  /** Number of photos (0–2), library only. */
  images: number;
  custom: boolean;
  archived?: boolean;
};

const library: Exercise[] = (libraryData as Omit<Exercise, "custom">[]).map((e) => ({ ...e, custom: false }));
const libraryById = new Map(library.map((e) => [e.id, e]));

export function groupOf(muscle: string): MuscleGroup | null {
  for (const [key, group] of Object.entries(MUSCLE_GROUPS)) {
    if ((group.muscles as readonly string[]).includes(muscle)) return key as MuscleGroup;
  }
  return null;
}

function fromCustom(row: typeof customExercises.$inferSelect): Exercise {
  const muscles = row.muscle && row.muscle in MUSCLE_GROUPS ? [MUSCLE_GROUPS[row.muscle as MuscleGroup].muscles[0]] : [];
  return {
    id: row.id,
    name: row.name,
    kind: (KINDS as readonly string[]).includes(row.kind) ? (row.kind as Kind) : "weight",
    equipment: row.equipment ?? "other",
    primary: [...muscles],
    images: 0,
    custom: true,
    archived: row.archived,
  };
}

/** Every exercise she can pick: her own first, then the library, A–Z. */
export function allExercises(): Exercise[] {
  const custom = db
    .select()
    .from(customExercises)
    .where(eq(customExercises.archived, false))
    .orderBy(asc(customExercises.name))
    .all()
    .map(fromCustom);
  return [...custom, ...library];
}

/** Any exercise by id, archived custom ones included (old workouts use them).
 *  An id that no longer resolves still gets a name, so history never breaks. */
export function getExercise(id: string): Exercise {
  const fromLibrary = libraryById.get(id);
  if (fromLibrary) return fromLibrary;
  const row = db.select().from(customExercises).where(eq(customExercises.id, id)).get();
  if (row) return fromCustom(row);
  return { id, name: "Unknown exercise", kind: "weight", equipment: "other", primary: [], images: 0, custom: true };
}

export function photoUrl(exercise: Pick<Exercise, "id">, frame: 0 | 1 = 0) {
  return withBase(`/exercises/${exercise.id}/${frame}.webp`);
}

export function allPhotoUrls() {
  return library.flatMap((e) => Array.from({ length: e.images }, (_, i) => photoUrl(e, i as 0 | 1)));
}

export type ExerciseDetails = { secondary: string[]; level: string; instructions: string[] };

let details: Promise<Record<string, ExerciseDetails>> | null = null;

/** Instructions and the rest, kept out of the app bundle and fetched once
 *  (from the offline cache after the first time). */
export function getDetails(id: string): Promise<ExerciseDetails | null> {
  details ??= fetch(withBase("/exercises/details.json")).then((r) => {
    if (!r.ok) throw new Error(`details.json: ${r.status}`);
    return r.json();
  });
  return details.then(
    (all) => all[id] ?? null,
    () => {
      // Forget the failure, so the next exercise she opens tries again.
      details = null;
      return null;
    },
  );
}

/** Lower-case words of a query all found in the name, in any order:
 *  "db press" finds "Dumbbell Bench Press". */
export function matches(exercise: Exercise, query: string) {
  const name = exercise.name.toLowerCase().replace(/dumbbell/g, "dumbbell db").replace(/barbell/g, "barbell bb");
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => name.includes(word));
}
