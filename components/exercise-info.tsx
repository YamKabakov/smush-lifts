"use client";

import { KIND_LABELS, equipmentLabel, getDetails, muscleLabel, type Exercise } from "@/lib/exercises";
import { useQuery } from "@/lib/store";
import { ExerciseAnimation } from "./exercise-thumb";
import { Card, SectionTitle } from "./ui";

/** Drawing, muscles, how-to and tips for one exercise. Shown on the
 *  exercise's page and in a sheet over a workout. */
export function ExerciseInfo({ exercise }: { exercise: Exercise }) {
  const details = useQuery(() => getDetails(exercise.id), [exercise.id]);
  const muscles = [...new Set([...exercise.primary, ...(details?.secondary ?? [])].map(muscleLabel))];
  const primary = new Set(exercise.primary.map(muscleLabel));

  return (
    <>
      <ExerciseAnimation exercise={exercise} />

      <div className="flex flex-wrap gap-2 pt-4">
        {muscles.map((m) => (
          <span key={m} className={`rounded-full px-3 py-1 text-sm font-bold ${primary.has(m) ? "bg-pink text-white" : "bg-blush"}`}>
            {m}
          </span>
        ))}
        <span className="rounded-full bg-blush px-3 py-1 text-sm font-bold">{equipmentLabel(exercise.equipment)}</span>
        <span className="rounded-full bg-blush px-3 py-1 text-sm font-bold">{KIND_LABELS[exercise.kind]}</span>
      </div>

      {details?.description && <p className="pt-4 text-muted">{details.description}</p>}

      {details && details.instructions.length > 0 && (
        <>
          <SectionTitle>How to</SectionTitle>
          <Card>
            <ol className="flex list-decimal flex-col gap-2 ps-5 marker:font-black marker:text-pink">
              {details.instructions.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Card>
        </>
      )}

      {details && details.tips.length > 0 && (
        <>
          <SectionTitle>Tips</SectionTitle>
          <ul className="flex flex-col gap-2 px-1">
            {details.tips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span aria-hidden className="pt-0.5 text-pink">♥</span>
                {tip}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
