"use client";

import Link from "next/link";
import { TrainingCalendar } from "@/components/training-calendar";
import { EmptyState, PageTitle } from "@/components/ui";
import { count, day, duration, lbs } from "@/lib/format";
import { trainingDays } from "@/lib/progress";
import { useQuery } from "@/lib/store";
import { listWorkouts, type WorkoutSummary } from "@/lib/workouts";

export default function History() {
  const data = useQuery(() => ({ workouts: listWorkouts(), days: trainingDays() }), []);
  if (!data) return <PageTitle>History</PageTitle>;
  const { workouts } = data;

  // Grouped by month, newest first.
  const months = new Map<string, WorkoutSummary[]>();
  for (const w of workouts) {
    const key = new Date(w.startedAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });
    months.set(key, [...(months.get(key) ?? []), w]);
  }

  return (
    <>
      <PageTitle>History</PageTitle>
      {workouts.length > 0 && <TrainingCalendar days={data.days} />}
      {workouts.length === 0 && (
        <EmptyState title="No workouts yet">Every workout you finish shows up here.</EmptyState>
      )}
      {[...months].map(([month, list]) => (
        <section key={month} className="pb-4">
          <h2 className="px-1 pb-2 text-sm font-extrabold tracking-wide text-muted uppercase">
            {month} · {count(list.length, "workout")}
          </h2>
          <ul className="flex flex-col gap-3">
            {list.map((w) => (
              <li key={w.id}>
                <Link href={`/history/view/?id=${w.id}`} className="block rounded-card bg-blush p-4 active:bg-pink-soft">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-lg font-extrabold">{w.name}</p>
                    <p className="shrink-0 text-sm font-bold text-muted">{day(w.startedAt)}</p>
                  </div>
                  <p className="pb-2 text-sm font-bold text-muted">
                    {[w.endedAt && duration(w.endedAt - w.startedAt), w.volume > 0 && lbs(w.volume), count(w.setCount, "set")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <ul className="text-sm">
                    {w.exercises.slice(0, 4).map((e, i) => (
                      <li key={i} className="truncate">
                        <span className="font-bold text-pink">{e.sets} ×</span> {e.name}
                      </li>
                    ))}
                    {w.exercises.length > 4 && <li className="text-muted">+{w.exercises.length - 4} more</li>}
                  </ul>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
