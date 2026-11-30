"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CustomExerciseForm } from "@/components/custom-exercise-form";
import { ExerciseAnimation } from "@/components/exercise-thumb";
import { Sheet } from "@/components/sheet";
import { BackLink, Card, SectionTitle, SoftButton } from "@/components/ui";
import { archiveCustomExercise } from "@/lib/custom-exercises";
import { EQUIPMENT_LABELS, KIND_LABELS, getDetails, getExercise, groupOf, type MuscleGroup } from "@/lib/exercises";
import { useQuery } from "@/lib/store";

export default function ExercisePage() {
  return (
    <Suspense>
      <ExerciseView />
    </Suspense>
  );
}

function ExerciseView() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const exercise = useQuery(() => getExercise(id), [id]);
  const details = useQuery(() => getDetails(id), [id]);
  const [editing, setEditing] = useState(false);

  if (!exercise) return null;
  const muscles = [...exercise.primary, ...(details?.secondary ?? [])];

  return (
    <>
      <BackLink href="/exercises/">Exercises</BackLink>
      <h1 className="pt-1 pb-4 text-[1.75rem] leading-tight font-black tracking-tight">{exercise.name}</h1>

      <ExerciseAnimation exercise={exercise} />

      <div className="flex flex-wrap gap-2 pt-4">
        {muscles.map((m, i) => (
          <span key={m} className={`rounded-full px-3 py-1 text-sm font-bold ${i < exercise.primary.length ? "bg-pink text-white" : "bg-blush"}`}>
            {m[0].toUpperCase() + m.slice(1)}
          </span>
        ))}
        <span className="rounded-full bg-blush px-3 py-1 text-sm font-bold">
          {EQUIPMENT_LABELS[exercise.equipment] ?? exercise.equipment}
        </span>
        <span className="rounded-full bg-blush px-3 py-1 text-sm font-bold">{KIND_LABELS[exercise.kind]}</span>
      </div>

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

      {exercise.custom && !exercise.archived && (
        <div className="flex flex-col gap-3 pt-6">
          <SoftButton onClick={() => setEditing(true)}>Edit exercise</SoftButton>
          <button
            onClick={async () => {
              if (!confirm(`Remove "${exercise.name}" from your exercises? Past workouts keep it.`)) return;
              await archiveCustomExercise(exercise.id);
              router.replace("/exercises/");
            }}
            className="min-h-12 font-bold text-red"
          >
            Remove exercise
          </button>
        </div>
      )}

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit exercise" tall>
        {editing && (
          <CustomExerciseForm
            id={exercise.id}
            initial={{
              name: exercise.name,
              kind: exercise.kind,
              muscle: (exercise.primary[0] && groupOf(exercise.primary[0])) as MuscleGroup | null,
              equipment: exercise.equipment,
            }}
            onSaved={() => setEditing(false)}
          />
        )}
      </Sheet>
    </>
  );
}
