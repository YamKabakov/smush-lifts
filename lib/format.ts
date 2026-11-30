import type { Kind } from "./exercises";
import type { SetValues } from "./workouts";

/** 95 → "95", 92.5 → "92.5", no trailing zeros. */
export function num(value: number | null | undefined) {
  if (value === null || value === undefined) return "";
  return String(Math.round(value * 100) / 100);
}

/** 90 → "1:30", 3725 → "1:02:05". */
export function clock(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** Typed digits read like a timer: "130" → 90 s, "2000" → 20 min. */
export function digitsToSeconds(digits: string): number | null {
  const d = digits.replace(/\D/g, "").slice(-6);
  if (!d) return null;
  const s = Number(d.slice(-2));
  const m = Number(d.slice(-4, -2) || 0);
  const h = Number(d.slice(0, -4) || 0);
  return h * 3600 + m * 60 + s;
}

/** One set in a few characters, the way the "previous" column shows it. */
export function describeSet(kind: Kind, set: SetValues) {
  switch (kind) {
    case "weight":
      return set.reps === null ? "" : `${num(set.weight ?? 0)} × ${set.reps}`;
    case "bodyweight":
      if (set.reps === null) return "";
      return set.weight ? `+${num(set.weight)} × ${set.reps}` : `${set.reps} reps`;
    case "assisted":
      return set.reps === null ? "" : `−${num(set.weight ?? 0)} × ${set.reps}`;
    case "duration":
      return clock(set.seconds);
    case "cardio":
      return [set.distance !== null && `${num(set.distance)} mi`, clock(set.seconds)].filter(Boolean).join(" · ");
  }
}

/** "Mon, Nov 30" (adds the year when it isn't this year). */
export function day(ms: number) {
  const date = new Date(ms);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function timeOfDay(ms: number) {
  return new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** 4500000 ms → "1h 15m", 1500000 → "25m". */
export function duration(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}

/** 12450 → "12,450 lbs". */
export function lbs(value: number) {
  return `${Math.round(value).toLocaleString("en-US")} lbs`;
}

/** 1 → "1 set", 3 → "3 sets". */
export function count(n: number, noun: string) {
  return `${n} ${n === 1 ? noun : `${noun}s`}`;
}
