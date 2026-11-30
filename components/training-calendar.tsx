"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { dayKey } from "@/lib/progress";
import { ChevronIcon, ChevronLeftIcon } from "./icons";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** A month at a glance: training days filled pink. Tapping one opens that
 *  day's workout. `days` comes from trainingDays(), loaded with the page. */
export function TrainingCalendar({ days }: { days: Map<string, number[]> }) {
  const router = useRouter();
  const [now] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1).getTime());

  const first = new Date(month);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday first
  const today = dayKey(now.getTime());
  const shift = (by: number) => setMonth(new Date(first.getFullYear(), first.getMonth() + by, 1).getTime());
  const isCurrentMonth = now.getMonth() === first.getMonth() && now.getFullYear() === first.getFullYear();
  const trained = Array.from({ length: count }, (_, i) => days.get(dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1).getTime())))
    .filter(Boolean).length;

  return (
    <section className="mb-5 rounded-card bg-blush p-4">
      <header className="flex items-center justify-between pb-2">
        <button onClick={() => shift(-1)} aria-label="Previous month" className="grid size-10 place-items-center rounded-full text-pink active:bg-pink-soft">
          <ChevronLeftIcon className="size-5" />
        </button>
        <div className="text-center">
          <p className="font-extrabold">{first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p>
          <p className="text-xs font-bold text-muted">{trained} {trained === 1 ? "day" : "days"} trained</p>
        </div>
        <button
          onClick={() => shift(1)}
          disabled={isCurrentMonth}
          aria-label="Next month"
          className="grid size-10 place-items-center rounded-full text-pink active:bg-pink-soft disabled:opacity-30"
        >
          <ChevronIcon className="size-5" />
        </button>
      </header>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="pb-1 text-xs font-extrabold text-muted">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`pad${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = new Date(first.getFullYear(), first.getMonth(), i + 1);
          const key = dayKey(date.getTime());
          const ids = days.get(key);
          return (
            <button
              key={key}
              disabled={!ids}
              onClick={() => ids && router.push(`/history/view/?id=${ids[ids.length - 1]}`)}
              aria-label={`${date.toLocaleDateString("en-US", { month: "long", day: "numeric" })}${ids ? `, ${ids.length} workout${ids.length > 1 ? "s" : ""}` : ""}`}
              className={`mx-auto grid size-9 place-items-center rounded-full text-sm font-bold ${
                ids ? "bg-pink text-white" : key === today ? "ring-2 ring-pink text-ink" : "text-ink"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </section>
  );
}
