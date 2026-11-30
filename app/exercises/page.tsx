"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CustomExerciseForm } from "@/components/custom-exercise-form";
import { ExerciseList } from "@/components/exercise-list";
import { ChevronIcon, PlusIcon } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { PageTitle } from "@/components/ui";

export default function Exercises() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const open = (id: string) => router.push(`/exercises/view/?id=${encodeURIComponent(id)}`);

  return (
    <>
      <PageTitle
        action={
          <button
            onClick={() => setCreating(true)}
            aria-label="Create your own exercise"
            className="mb-1 grid size-11 place-items-center rounded-full bg-blush text-pink"
          >
            <PlusIcon className="size-6" />
          </button>
        }
      >
        Exercises
      </PageTitle>

      <ExerciseList onSelect={(exercise) => open(exercise.id)} trailing={() => <ChevronIcon className="size-5 shrink-0 text-muted" />} />

      <Sheet open={creating} onClose={() => setCreating(false)} title="New exercise" tall>
        {creating && (
          <CustomExerciseForm
            onSaved={(id) => {
              setCreating(false);
              open(id);
            }}
          />
        )}
      </Sheet>
    </>
  );
}
