import { db } from "@/db";
import { sets, workoutExercises, workouts } from "@/db/schema";
import { insertCustomExercise } from "./custom-exercises";
import { allExercises, getExercise, type Exercise, type Kind } from "./exercises";
import { saved } from "./store";

/**
 * Reads Hevy's workout export (Profile → Settings → Export & Import Data →
 * Export Workouts): one CSV row per set, with columns
 *
 *   title, start_time, end_time, description, exercise_title, superset_id,
 *   exercise_notes, set_index, set_type, weight_lbs | weight_kg, reps,
 *   distance_miles | distance_km, duration_seconds, rpe
 *
 * Kilograms and kilometres are converted to lbs and miles. Re-importing the
 * same file is harmless: workouts already here (same start time) are skipped.
 */

export type HevySet = {
  type: "normal" | "warmup" | "drop" | "failure";
  weight: number | null;
  reps: number | null;
  distance: number | null;
  seconds: number | null;
  rpe: number | null;
};
export type HevyExercise = { title: string; notes: string | null; superset: string | null; sets: HevySet[] };
export type HevyWorkout = { title: string; start: number; end: number; notes: string | null; exercises: HevyExercise[] };

/* -------------------------------------------------------------------- CSV */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** "28 Apr 2023, 17:02" (Hevy's own), "2024-01-15 10:00:00" or ISO — all as
 *  local time on her phone. */
export function parseHevyDate(text: string): number | null {
  const t = text.trim();
  const hevy = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})/.exec(t);
  if (hevy) {
    const month = MONTHS[hevy[2].toLowerCase()];
    if (month === undefined) return null;
    return new Date(+hevy[3], month, +hevy[1], +hevy[4], +hevy[5]).getTime();
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(t);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], +iso[4], +iso[5], +(iso[6] ?? 0)).getTime();
  const parsed = Date.parse(t);
  return Number.isFinite(parsed) ? parsed : null;
}

export class HevyFormatError extends Error {}

export function parseHevy(text: string): HevyWorkout[] {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ""));
  if (!header) throw new HevyFormatError("The file is empty.");
  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  for (const needed of ["title", "start_time", "exercise_title", "set_type"]) {
    if (!(needed in col)) throw new HevyFormatError("This doesn't look like a Hevy workout export.");
  }
  const get = (row: string[], name: string) => (name in col ? (row[col[name]] ?? "").trim() : "");
  const number = (row: string[], name: string) => {
    const v = Number.parseFloat(get(row, name));
    return Number.isFinite(v) ? v : null;
  };
  const kg = "weight_kg" in col && !("weight_lbs" in col);
  const km = "distance_km" in col && !("distance_miles" in col);

  const byWorkout = new Map<string, HevyWorkout>();
  for (const row of rows) {
    const start = parseHevyDate(get(row, "start_time"));
    if (start === null) continue;
    const key = `${start}|${get(row, "title")}`;
    let workout = byWorkout.get(key);
    if (!workout) {
      const end = parseHevyDate(get(row, "end_time")) ?? start + 3600_000;
      workout = { title: get(row, "title") || "Workout", start, end: Math.max(end, start), notes: get(row, "description") || null, exercises: [] };
      byWorkout.set(key, workout);
    }

    // Consecutive rows of the same exercise are one block; the same
    // exercise again later in the workout starts a new block.
    const title = get(row, "exercise_title");
    let exercise = workout.exercises.at(-1);
    const setIndex = number(row, "set_index");
    if (!exercise || exercise.title !== title || (setIndex === 0 && exercise.sets.length > 0)) {
      exercise = { title, notes: get(row, "exercise_notes") || null, superset: get(row, "superset_id") || null, sets: [] };
      workout.exercises.push(exercise);
    }

    const rawWeight = number(row, kg ? "weight_kg" : "weight_lbs");
    const rawDistance = number(row, km ? "distance_km" : "distance_miles");
    const type = get(row, "set_type").toLowerCase();
    exercise.sets.push({
      type: type === "warmup" ? "warmup" : type === "dropset" || type === "drop" ? "drop" : type === "failure" ? "failure" : "normal",
      weight: rawWeight === null ? null : round(kg ? rawWeight * 2.20462 : rawWeight, 2),
      reps: number(row, "reps"),
      distance: rawDistance === null ? null : round(km ? rawDistance * 0.621371 : rawDistance, 2),
      seconds: number(row, "duration_seconds"),
      rpe: number(row, "rpe"),
    });
  }
  return [...byWorkout.values()].sort((a, b) => a.start - b.start);
}

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/* --------------------------------------------------------------- matching */

/** Hevy names that don't simply match a library name. Ids that ever go
 *  missing from the library are ignored. */
const ALIASES: Record<string, string> = {
  "squat (barbell)": "squat",
  "squat (smith machine)": "smith-machine-squat",
  "bench press (barbell)": "bench-press",
  "bench press (dumbbell)": "db-bench-press",
  "incline bench press (dumbbell)": "incline-db-press",
  "deadlift (barbell)": "deadlift",
  "romanian deadlift (barbell)": "romanian-deadlift",
  "romanian deadlift (dumbbell)": "dumbbell-romanian-deadlift",
  "romanian deadlift (smith machine)": "smith-machine-rdl",
  "sumo deadlift (barbell)": "sumo-deadlift",
  "hip thrust (barbell)": "hip-thrust",
  "hip thrust (smith machine)": "smith-machine-hip-thrust",
  "hip abduction (machine)": "hip-abduction",
  "hip adduction (machine)": "hip-adduction",
  "glute kickback (cable)": "cable-kickback",
  "glute bridge": "glute-bridge",
  "lat pulldown (cable)": "lat-pulldown",
  "seated cable row - v grip (cable)": "seated-cable-row",
  "seated cable row - bar grip (cable)": "seated-cable-row",
  "leg press (machine)": "leg-press",
  "leg extension (machine)": "leg-extension",
  "seated leg curl (machine)": "seated-leg-curl",
  "lying leg curl (machine)": "leg-curl",
  "hack squat (machine)": "hack-squat",
  "bulgarian split squat": "bulgarian-split-squat",
  "goblet squat": "goblet-squat",
  "goblet squat (kettlebell)": "goblet-squat",
  "lunge (dumbbell)": "db-lunge",
  "walking lunge": "walking-lunge",
  "walking lunge (dumbbell)": "walking-lunge",
  "step up": "step-ups",
  "step up (dumbbell)": "step-ups",
  "lateral raise (dumbbell)": "lateral-raise",
  "lateral raise (cable)": "cable-lateral-raise",
  "face pull (cable)": "face-pull",
  "shoulder press (dumbbell)": "dumbbell-shoulder-press",
  "shoulder press (machine)": "machine-shoulder-press",
  "shoulder press (machine plates)": "machine-shoulder-press",
  "overhead press (barbell)": "ohp",
  "chest press (machine)": "chest-press-machine",
  "chest fly (machine)": "machine-chest-fly",
  "triceps pushdown": "tricep-pushdown",
  "triceps rope pushdown": "tricep-pushdown",
  "bicep curl (dumbbell)": "bicep-curl",
  "bicep curl (barbell)": "barbell-curl",
  "bicep curl (cable)": "cable-curl",
  "bent over row (barbell)": "barbell-row",
  "back extension (hyperextension)": "back-extension",
  "cable crunch": "cable-crunch",
  "crunch": "crunches",
  "hanging leg raise": "hanging-leg-raise",
  "standing calf raise (machine)": "standing-calf-raise",
  "seated calf raise": "seated-calf-raise",
  "good morning (barbell)": "good-morning",
  "push up": "push-up",
  "pull up": "pull-up",
  "pull up (assisted)": "assisted-pull-ups",
  plank: "plank",
  treadmill: "treadmill-running",
  running: "running",
  walking: "walking",
  "stair machine": "stair-climber",
  "elliptical trainer": "elliptical-trainer",
  spinning: "stationary-bike",
};

const EQUIPMENT_WORDS: Record<string, string> = {
  barbell: "barbell",
  dumbbell: "dumbbell",
  cable: "cable",
  machine: "machine",
  "smith machine": "smith machine",
  kettlebell: "kettlebell",
  band: "banded",
  bodyweight: "",
  weighted: "weighted",
  assisted: "assisted",
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bdb\b/g, "dumbbell")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(\w+?)s\b/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

export type Match = { exerciseId: string | null; confidence: "exact" | "guess" | "none" };

/** Finds the library exercise for a Hevy exercise name. */
export function matchExercise(title: string, library: Exercise[]): Match {
  const known = ALIASES[title.toLowerCase().trim()];
  if (known && library.some((e) => e.id === known)) return { exerciseId: known, confidence: "exact" };

  const [, base = title, equipment = ""] = /^(.*?)\s*(?:\(([^)]+)\))?$/.exec(title.trim()) ?? [];
  const equip = EQUIPMENT_WORDS[equipment.toLowerCase()] ?? equipment.toLowerCase();
  const candidates = [`${equip} ${base}`, `${base} ${equip}`, base].map(normalize);
  const byName = new Map(library.map((e) => [normalize(e.name), e.id]));
  for (const c of candidates) {
    const hit = byName.get(c);
    if (hit) return { exerciseId: hit, confidence: "exact" };
  }

  // Closest by shared words, preferring the same equipment.
  const words = new Set(normalize(`${base} ${equip}`).split(" ").filter(Boolean));
  let best: { id: string; score: number } | null = null;
  for (const e of library) {
    const theirs = new Set(normalize(e.name).split(" "));
    const shared = [...words].filter((w) => theirs.has(w)).length;
    let score = shared / new Set([...words, ...theirs]).size;
    if (equip && normalize(e.name).includes(normalize(equip))) score += 0.1;
    if (!best || score > best.score) best = { id: e.id, score };
  }
  return best && best.score >= 0.5 ? { exerciseId: best.id, confidence: "guess" } : { exerciseId: null, confidence: "none" };
}

/** Every distinct Hevy exercise in the file, how often she did it, and its
 *  best library match. */
export function exerciseMatches(workoutsIn: HevyWorkout[]) {
  const library = allExercises().filter((e) => !e.custom);
  const mine = allExercises().filter((e) => e.custom);
  const counts = new Map<string, number>();
  for (const w of workoutsIn) for (const e of w.exercises) counts.set(e.title, (counts.get(e.title) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([title, times]) => {
      const own = mine.find((e) => e.name.toLowerCase() === title.toLowerCase());
      const match = own ? { exerciseId: own.id, confidence: "exact" as const } : matchExercise(title, library);
      return { title, times, ...match };
    });
}

/* ----------------------------------------------------------------- import */

/** What a set records, guessed from the numbers Hevy has for it. */
function guessKind(ex: HevyExercise[]): Kind {
  const all = ex.flatMap((e) => e.sets);
  if (all.some((s) => s.distance)) return "cardio";
  if (all.every((s) => !s.reps) && all.some((s) => s.seconds)) return "duration";
  if (all.every((s) => !s.weight)) return "bodyweight";
  return "weight";
}

/**
 * Writes the workouts. `mapping` says which exercise each Hevy name becomes:
 * an exercise id, or null to add it as one of her own exercises.
 *
 * All or nothing: everything is written in one transaction, so a failure
 * part-way leaves no half-imported workout behind (which a second import
 * would then skip, since its start time is already taken).
 */
export async function importHevy(workoutsIn: HevyWorkout[], mapping: Record<string, string | null>) {
  const result = db.transaction(() => writeImport(workoutsIn, mapping));
  await saved();
  return result;
}

function writeImport(workoutsIn: HevyWorkout[], mapping: Record<string, string | null>) {
  const ids: Record<string, string> = {};
  for (const [title, id] of Object.entries(mapping)) {
    if (id) ids[title] = id;
    else {
      const uses = workoutsIn.flatMap((w) => w.exercises.filter((e) => e.title === title));
      ids[title] = insertCustomExercise({ name: title, kind: guessKind(uses), muscle: null, equipment: null });
    }
  }

  const existing = new Set(db.select({ startedAt: workouts.startedAt }).from(workouts).all().map((w) => w.startedAt));
  let imported = 0;
  let skipped = 0;
  for (const w of workoutsIn) {
    if (existing.has(w.start)) {
      skipped++;
      continue;
    }
    const { id } = db
      .insert(workouts)
      .values({ name: w.title, startedAt: w.start, endedAt: w.end, notes: w.notes })
      .returning({ id: workouts.id })
      .get();
    const groups = new Map<string, number>();
    w.exercises.forEach((e, position) => {
      const superset = e.superset ? (groups.get(e.superset) ?? groups.set(e.superset, groups.size + 1).get(e.superset)!) : null;
      const item = db
        .insert(workoutExercises)
        .values({ workoutId: id, exerciseId: ids[e.title] ?? getExercise(e.title).id, position, superset, notes: e.notes })
        .returning({ id: workoutExercises.id })
        .get();
      e.sets.forEach((s, i) =>
        db.insert(sets).values({ workoutExerciseId: item.id, position: i, ...s, reps: s.reps === null ? null : Math.round(s.reps), seconds: s.seconds === null ? null : Math.round(s.seconds), done: true }).run(),
      );
    });
    imported++;
  }
  return { imported, skipped };
}
