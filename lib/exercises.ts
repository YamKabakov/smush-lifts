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

/** RepDB's muscles, grouped into the chips she filters by. The first muscle
 *  of a group stands in for the group on her own exercises. */
export const MUSCLE_GROUPS = {
  glutes: { label: "Glutes", muscles: ["gluteus_maximus", "gluteus_medius", "abductors"] },
  legs: {
    label: "Legs",
    muscles: ["quadriceps", "hamstrings", "adductors", "gastrocnemius", "soleus", "hip_flexors", "tibialis_anterior"],
  },
  back: { label: "Back", muscles: ["latissimus_dorsi", "rhomboids", "trapezius", "erector_spinae", "quadratus_lumborum"] },
  chest: { label: "Chest", muscles: ["pectoralis_major"] },
  shoulders: {
    label: "Shoulders",
    muscles: ["lateral_deltoid", "anterior_deltoid", "posterior_deltoid", "infraspinatus_teres_minor"],
  },
  arms: {
    label: "Arms",
    muscles: ["biceps_brachii", "triceps_brachii", "brachialis", "brachioradialis", "forearm_flexors", "forearm_extensors"],
  },
  core: { label: "Core", muscles: ["rectus_abdominis", "obliques", "transverse_abdominis"] },
} as const;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;

const MUSCLE_LABELS: Record<string, string> = {
  gluteus_maximus: "Glutes",
  gluteus_medius: "Side glutes",
  abductors: "Outer hips",
  quadriceps: "Quads",
  hamstrings: "Hamstrings",
  adductors: "Inner thighs",
  gastrocnemius: "Calves",
  soleus: "Calves",
  hip_flexors: "Hip flexors",
  tibialis_anterior: "Shins",
  latissimus_dorsi: "Lats",
  rhomboids: "Upper back",
  trapezius: "Traps",
  erector_spinae: "Lower back",
  quadratus_lumborum: "Lower back",
  pectoralis_major: "Chest",
  lateral_deltoid: "Side delts",
  anterior_deltoid: "Front delts",
  posterior_deltoid: "Rear delts",
  infraspinatus_teres_minor: "Rotator cuff",
  biceps_brachii: "Biceps",
  triceps_brachii: "Triceps",
  brachialis: "Biceps",
  brachioradialis: "Forearms",
  forearm_flexors: "Forearms",
  forearm_extensors: "Forearms",
  rectus_abdominis: "Abs",
  obliques: "Obliques",
  transverse_abdominis: "Deep core",
};

export function muscleLabel(muscle: string) {
  return MUSCLE_LABELS[muscle] ?? humanize(muscle);
}

/** The equipment she picks from for her own exercises; library exercises
 *  use RepDB's (many specific machines), shown via `equipmentLabel`. */
export const CUSTOM_EQUIPMENT = ["machine", "cable", "dumbbell", "barbell", "bodyweight", "kettlebell", "resistance_band", "none"];

const EQUIPMENT_LABELS: Record<string, string> = {
  bodyweight: "Bodyweight",
  none: "No equipment",
  ez_bar: "EZ bar",
  resistance_band: "Band",
  loop_band: "Loop band",
  bosu_ball: "Balance dome",
  suspension_trainer: "TRX",
  pull_up_bar: "Pull-up bar",
};

export function equipmentLabel(equipment: string) {
  return EQUIPMENT_LABELS[equipment] ?? humanize(equipment);
}

function humanize(key: string) {
  const words = key.replace(/_/g, " ");
  return words[0].toUpperCase() + words.slice(1);
}

/** Gym staples, listed first until her own recent exercises take over.
 *  Glute-heavy on purpose — that's how she trains. */
export const POPULAR = [
  "hip-thrust", "smith-machine-hip-thrust", "hip-abduction", "hip-adduction", "cable-kickback", "glute-bridge",
  "romanian-deadlift", "dumbbell-romanian-deadlift", "squat", "smith-machine-squat", "goblet-squat",
  "bulgarian-split-squat", "leg-press", "hack-squat", "leg-extension", "seated-leg-curl", "leg-curl",
  "walking-lunge", "db-lunge", "step-ups", "deadlift", "sumo-deadlift", "back-extension", "standing-calf-raise",
  "lat-pulldown", "seated-cable-row", "assisted-pull-ups", "pull-up", "face-pull", "dumbbell-shoulder-press",
  "machine-shoulder-press", "lateral-raise", "cable-lateral-raise", "chest-press-machine", "incline-db-press",
  "db-bench-press", "bench-press", "push-up", "bicep-curl", "tricep-pushdown", "plank", "cable-crunch",
  "hanging-leg-raise", "kettlebell-swing", "incline-treadmill-walk", "treadmill-running", "stair-climber",
  "stationary-bike", "elliptical-trainer",
];

export type Exercise = {
  id: string;
  name: string;
  kind: Kind;
  equipment: string;
  /** RepDB muscle keys (e.g. "gluteus_maximus"). */
  primary: string[];
  /** Number of drawings: 2 (start, end), 1 (a single pose), 0 (hers). */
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

export function drawingUrl(exercise: Pick<Exercise, "id">, frame: 0 | 1 = 0) {
  return withBase(`/exercises/${exercise.id}/${frame}.webp`);
}

/** The small picture lists use; all of them are saved at install. */
export function thumbUrl(exercise: Pick<Exercise, "id">) {
  return withBase(`/exercises/${exercise.id}/thumb.webp`);
}

export function allDrawingUrls() {
  return library.flatMap((e) => Array.from({ length: e.images }, (_, i) => drawingUrl(e, i as 0 | 1)));
}

export type ExerciseDetails = {
  secondary: string[];
  level: string | null;
  description: string | null;
  instructions: string[];
  tips: string[];
};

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
