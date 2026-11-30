"use client";

import { useState } from "react";
import { describeSet } from "@/lib/format";
import type { SetType, WorkoutView } from "@/lib/workouts";
import { ExerciseInfo } from "./exercise-info";
import { CrownIcon } from "./icons";
import { ExerciseThumb } from "./exercise-thumb";
import { Sheet } from "./sheet";

const TYPE_LABEL: Record<SetType, string> = { normal: "", warmup: "Warm-up", drop: "Drop set", failure: "To failure" };

/** A finished workout, read-only: what she did, set by set, with a crown
 *  on each set that set a record. */
export function WorkoutSummary({ workout, recordSets = new Set() }: { workout: WorkoutView; recordSets?: Set<number> }) {
  const [info, setInfo] = useState<string | null>(null);
  const open = workout.exercises.find((e) => e.exercise.id === info)?.exercise;

  return (
    <>
      {workout.notes && <p className="mb-4 rounded-2xl bg-blush px-4 py-3">{workout.notes}</p>}
      <ul className="flex flex-col gap-3">
        {workout.exercises.map((item) => {
          let working = 0;
          return (
            <li
              key={item.id}
              className={`rounded-card bg-ground p-3 shadow-card ring-1 ring-rule ${item.superset !== null ? "border-l-4 border-pink-bright" : ""}`}
            >
              <button onClick={() => setInfo(item.exercise.id)} className="flex w-full items-center gap-3 pb-2 text-start">
                <ExerciseThumb exercise={item.exercise} size="size-10" />
                <span className="min-w-0 flex-1 truncate text-lg font-extrabold">{item.exercise.name}</span>
              </button>
              {item.notes && <p className="pb-2 text-sm text-muted">{item.notes}</p>}
              <ol className="flex flex-col">
                {item.sets.map((set) => {
                  const type = set.type as SetType;
                  if (type !== "warmup") working += 1;
                  return (
                    <li key={set.id} className="flex items-baseline gap-3 border-t border-rule py-1.5">
                      <span className={`w-6 text-center font-black ${type === "normal" ? "text-ink" : "text-pink"}`}>
                        {type === "normal" ? working : type === "warmup" ? "W" : type[0].toUpperCase()}
                      </span>
                      <span className="flex flex-1 items-center gap-1.5 font-bold">
                        {describeSet(item.exercise.kind, set) || "0"}
                        {recordSets.has(set.id) && <CrownIcon className="size-4 text-pink" aria-label="Personal record" />}
                      </span>
                      <span className="text-sm text-muted">
                        {[TYPE_LABEL[type], set.rpe !== null && `RPE ${set.rpe}`].filter(Boolean).join(" · ")}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ul>

      <Sheet open={Boolean(open)} onClose={() => setInfo(null)} title={open?.name ?? ""} tall>
        {open && (
          <div className="p-5">
            <ExerciseInfo exercise={open} />
          </div>
        )}
      </Sheet>
    </>
  );
}
