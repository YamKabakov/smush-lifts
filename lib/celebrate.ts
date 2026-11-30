import { NOTES, type NoteKind } from "./notes";
import { weeklyStreak, workoutRecords } from "./progress";
import { getSetting, setSetting } from "./settings";
import { getWorkout, listWorkouts, updateWorkout } from "./workouts";

const MILESTONES = new Set([2, 4, 8, 12, 16, 20, 26, 39, 52]);

/**
 * Picks what the finish screen celebrates and which note from Yam goes with
 * it, and stores the note on the workout so it stays the same later.
 * Called once, right after a workout is finished.
 */
export async function celebrateFinish(workoutId: number) {
  const workout = getWorkout(workoutId);
  if (!workout) return;
  const goal = getSetting("weeklyGoal");
  const streak = weeklyStreak(goal);
  const justHitGoal = streak.thisWeek === goal;

  let kind: NoteKind = "finish";
  if (listWorkouts().length === 1) kind = "first";
  else if (justHitGoal && MILESTONES.has(streak.current)) kind = "streak";
  else if (justHitGoal) kind = "goal";
  else if (workoutRecords(workout).length > 0) kind = "pr";

  const seen = new Set(getSetting("seenNotes"));
  const pool = NOTES[kind];
  const fresh = pool.filter((n) => !seen.has(n.id));
  // Every note of this kind seen: start that kind over.
  const choices = fresh.length ? fresh : pool;
  if (!fresh.length) pool.forEach((n) => seen.delete(n.id));
  const note = choices[Math.floor(Math.random() * choices.length)];
  seen.add(note.id);

  await setSetting("seenNotes", [...seen]);
  await updateWorkout(workoutId, { yamNote: note.id });
}

/** The note's words, with the streak length filled in. */
export function noteText(text: string, weeks: number) {
  return text.replace(/\{n\}/g, String(weeks));
}
