"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CustomExerciseForm } from "@/components/custom-exercise-form";
import { useDialogs } from "@/components/dialogs";
import { ExerciseInfo } from "@/components/exercise-info";
import { Sheet } from "@/components/sheet";
import { BackLink, SoftButton } from "@/components/ui";
import { archiveCustomExercise } from "@/lib/custom-exercises";
import { getExercise, groupOf, type MuscleGroup } from "@/lib/exercises";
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
  const { confirm } = useDialogs();
  const exercise = useQuery(() => getExercise(id), [id]);
  const [editing, setEditing] = useState(false);

  if (!exercise) return null;

  return (
    <>
      <BackLink href="/exercises/">Exercises</BackLink>
      <h1 className="pt-1 pb-4 text-[1.75rem] leading-tight font-black tracking-tight">{exercise.name}</h1>

      <ExerciseInfo exercise={exercise} />

      {exercise.custom && !exercise.archived && (
        <div className="flex flex-col gap-3 pt-6">
          <SoftButton onClick={() => setEditing(true)}>Edit exercise</SoftButton>
          <button
            onClick={async () => {
              const ok = await confirm({
                title: `Remove ${exercise.name}?`,
                message: "It disappears from your exercise list. Past workouts keep it.",
                action: "Remove exercise",
                danger: true,
              });
              if (!ok) return;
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
