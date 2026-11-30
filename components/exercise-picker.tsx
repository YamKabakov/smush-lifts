"use client";

import { useState } from "react";
import { CustomExerciseForm } from "./custom-exercise-form";
import { ExerciseList } from "./exercise-list";
import { CheckIcon, PlusIcon } from "./icons";
import { Sheet } from "./sheet";

/** Pick one or more exercises to add to a workout or routine, in the order
 *  tapped. Her own exercises can be created right here. */
export function ExercisePicker({
  open,
  onClose,
  onPick,
  single = false,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ids: string[]) => void;
  /** Choose exactly one; tapping it picks it. */
  single?: boolean;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const close = () => {
    setPicked([]);
    setCreating(false);
    onClose();
  };
  const toggle = (id: string) => {
    if (single) {
      onPick([id]);
      return close();
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      tall
      title={creating ? "New exercise" : single ? "Choose exercise" : "Add exercises"}
      action={
        !creating &&
        !single && (
          <button
            disabled={!picked.length}
            onClick={() => {
              onPick(picked);
              close();
            }}
            className="min-h-11 rounded-full bg-pink px-4 font-extrabold text-white disabled:opacity-40"
          >
            Add{picked.length ? ` (${picked.length})` : ""}
          </button>
        )
      }
    >
      {creating ? (
        <CustomExerciseForm
          onSaved={(id) => {
            if (single) {
              onPick([id]);
              return close();
            }
            setPicked((p) => [...p, id]);
            setCreating(false);
          }}
        />
      ) : (
        <div className="px-5 pt-3">
          <ExerciseList
            selected={new Set(picked)}
            onSelect={(exercise) => toggle(exercise.id)}
            header={
              <button
                onClick={() => setCreating(true)}
                className="flex min-h-14 w-full items-center gap-3 border-b border-rule font-bold text-pink"
              >
                <span className="grid size-12 place-items-center rounded-xl bg-blush">
                  <PlusIcon className="size-6" />
                </span>
                Create your own exercise
              </button>
            }
            trailing={(exercise) => {
              const n = picked.indexOf(exercise.id);
              return (
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-black ${
                    n >= 0 ? "border-pink bg-pink text-white" : "border-rule"
                  }`}
                >
                  {n >= 0 ? n + 1 : <CheckIcon className="size-4 text-transparent" />}
                </span>
              );
            }}
          />
        </div>
      )}
    </Sheet>
  );
}
