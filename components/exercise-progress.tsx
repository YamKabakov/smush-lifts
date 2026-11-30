"use client";

import Link from "next/link";
import { useState } from "react";
import type { Exercise } from "@/lib/exercises";
import { clock, day, describeSet, lbs, num } from "@/lib/format";
import { exerciseBests, exerciseSeries, exerciseSessions } from "@/lib/progress";
import { useQuery } from "@/lib/store";
import { CrownIcon } from "./icons";
import { LineChart } from "./line-chart";
import { Card, EmptyState, SectionTitle } from "./ui";

/** Her records, a chart and every session for one exercise. */
export function ExerciseProgress({ exercise }: { exercise: Exercise }) {
  const data = useQuery(
    () => ({
      bests: exerciseBests(exercise.id),
      series: exerciseSeries(exercise.id),
      sessions: exerciseSessions(exercise.id),
    }),
    [exercise.id],
  );
  const [metric, setMetric] = useState(0);
  if (!data) return null;

  if (data.sessions.length === 0) {
    return <EmptyState title="Not done yet">Log this exercise in a workout and your records and progress show up here.</EmptyState>;
  }

  const lines = data.series.filter((s) => s.points.length >= 2);
  const line = lines[Math.min(metric, lines.length - 1)];
  const format = (v: number) =>
    line?.key === "time" ? clock(v) : line?.key === "distance" ? `${num(v)} mi` : line?.key === "reps" ? `${v} reps` : line?.key === "volume" ? lbs(v) : `${num(Math.round(v))} lbs`;

  return (
    <>
      {data.bests.length > 0 && (
        <>
          <SectionTitle>Your records</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {data.bests.map((b) => (
              <Card key={b.kind} className="flex flex-col gap-1">
                <span className="flex items-center gap-1 text-xs font-extrabold tracking-wide text-muted uppercase">
                  <CrownIcon className="size-4 text-pink" />
                  {b.label}
                </span>
                <span className="text-2xl font-black">{b.display}</span>
              </Card>
            ))}
          </div>
        </>
      )}

      {line && (
        <>
          <SectionTitle>Progress</SectionTitle>
          {lines.length > 1 && (
            <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
              {lines.map((l, i) => (
                <button
                  key={l.key}
                  onClick={() => setMetric(i)}
                  aria-pressed={l === line}
                  className={`min-h-9 shrink-0 rounded-full px-4 text-sm font-bold ${l === line ? "bg-pink text-white" : "bg-blush"}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          <p className="pb-1 text-sm font-bold text-muted">{line.label}</p>
          <LineChart
            points={line.points}
            format={format}
            tick={line.key === "time" ? clock : undefined}
            label={line.label}
          />
        </>
      )}

      <SectionTitle>History</SectionTitle>
      <ul className="flex flex-col gap-2">
        {data.sessions.map((s) => (
          <li key={s.workoutId}>
            <Link href={`/history/view/?id=${s.workoutId}`} className="block rounded-2xl bg-blush px-4 py-3 active:bg-pink-soft">
              <span className="flex justify-between gap-3 text-sm font-bold text-muted">
                <span className="truncate">{s.name}</span>
                <span className="shrink-0">{day(s.startedAt)}</span>
              </span>
              <span className="block pt-1 font-bold">
                {s.sets
                  .filter((x) => x.type !== "warmup")
                  .map((x) => describeSet(exercise.kind, x))
                  .join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
