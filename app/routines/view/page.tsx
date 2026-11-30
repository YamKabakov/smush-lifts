"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useDialogs } from "@/components/dialogs";
import { EditableTitle } from "@/components/editable-title";
import { ExercisePicker } from "@/components/exercise-picker";
import { ExerciseThumb } from "@/components/exercise-thumb";
import { DotsIcon, MinusIcon, PlusIcon } from "@/components/icons";
import { Sheet, SheetButton } from "@/components/sheet";
import { BackLink, EmptyState, PrimaryButton, SoftButton } from "@/components/ui";
import {
  addRoutineExercises,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listRoutines,
  moveRoutine,
  moveRoutineExercise,
  removeRoutineExercise,
  toggleRoutineSuperset,
  updateRoutine,
  updateRoutineExercise,
  type RoutineExerciseView,
} from "@/lib/routines";
import { useQuery } from "@/lib/store";
import { activeWorkout, startWorkout } from "@/lib/workouts";

export default function RoutinePage() {
  return (
    <Suspense>
      <RoutineEditor />
    </Suspense>
  );
}

function RoutineEditor() {
  const id = Number(useSearchParams().get("id"));
  const router = useRouter();
  const routine = useQuery(() => getRoutine(id), [id]);
  const order = useQuery(() => listRoutines().map((r) => r.id), []);
  const [menu, setMenu] = useState(false);
  const running = useQuery(() => activeWorkout(), []);
  const [picking, setPicking] = useState(false);
  const { confirm } = useDialogs();

  if (routine === undefined) return null;
  if (routine === null) return <EmptyState title="Routine not found">It may have been deleted.</EmptyState>;

  const start = async () => {
    if (running) {
      const resume = await confirm({
        title: `${running.name} is still going`,
        message: "Finish or discard it before starting another workout.",
        action: "Go to it",
      });
      if (resume) router.push("/workout/");
      return;
    }
    await startWorkout(routine.id);
    router.push("/workout/");
  };

  return (
    <>
      <div className="flex items-center justify-between">
        <BackLink href="/">Home</BackLink>
        <button onClick={() => setMenu(true)} aria-label="Routine options" className="grid size-11 place-items-center rounded-full text-muted active:bg-blush">
          <DotsIcon className="size-6" />
        </button>
      </div>
      <div className="pt-1 pb-4">
        <EditableTitle what="routine" value={routine.name} onSave={(name) => updateRoutine(routine.id, { name })} />
      </div>

      {routine.exercises.length > 0 && (
        <PrimaryButton onClick={start} className="mb-5">
          Start {routine.name}
        </PrimaryButton>
      )}

      <ol className="flex flex-col gap-3">
        {routine.exercises.map((step, index) => (
          <Step key={step.id} step={step} first={index === 0} last={index === routine.exercises.length - 1} />
        ))}
      </ol>

      <Sheet open={menu} onClose={() => setMenu(false)} title={routine.name}>
        <SheetButton
          onClick={async () => {
            setMenu(false);
            const copy = await duplicateRoutine(routine.id);
            router.push(`/routines/view/?id=${copy}`);
          }}
        >
          Duplicate routine
        </SheetButton>
        <SheetButton disabled={order?.[0] === routine.id} onClick={() => moveRoutine(routine.id, -1).then(() => setMenu(false))}>
          Move up on Home
        </SheetButton>
        <SheetButton disabled={order?.at(-1) === routine.id} onClick={() => moveRoutine(routine.id, 1).then(() => setMenu(false))}>
          Move down on Home
        </SheetButton>
      </Sheet>

      {routine.exercises.length === 0 && (
        <EmptyState title="No exercises yet">Add the exercises you do, in order. You can set sets and reps for each.</EmptyState>
      )}

      <SoftButton className="mt-4" onClick={() => setPicking(true)}>
        <PlusIcon className="size-5" />
        Add exercises
      </SoftButton>

      <button
        onClick={async () => {
          const ok = await confirm({
            title: `Delete ${routine.name}?`,
            message: "Workouts you did with it stay in your history.",
            action: "Delete routine",
            danger: true,
          });
          if (!ok) return;
          await deleteRoutine(routine.id);
          router.replace("/");
        }}
        className="mt-6 min-h-12 w-full font-bold text-red"
      >
        Delete routine
      </button>

      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(ids) => addRoutineExercises(routine.id, ids)} />
    </>
  );
}

function Step({ step, first, last }: { step: RoutineExerciseView; first: boolean; last: boolean }) {
  const [menu, setMenu] = useState(false);
  const timed = step.exercise.kind === "duration" || step.exercise.kind === "cardio";

  return (
    <li className={`rounded-card bg-ground p-3 shadow-card ring-1 ring-rule ${step.superset !== null ? "border-l-4 border-pink-bright" : ""}`}>
      <div className="flex items-center gap-3">
        <ExerciseThumb exercise={step.exercise} size="size-11" />
        <p className="min-w-0 flex-1">
          <span className="block truncate font-extrabold">{step.exercise.name}</span>
          {step.superset !== null && <span className="block text-xs font-extrabold tracking-wide text-muted uppercase">Superset</span>}
        </p>
        <button onClick={() => setMenu(true)} aria-label={`${step.exercise.name} options`} className="grid size-11 place-items-center rounded-full text-muted">
          <DotsIcon className="size-6" />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 pt-2 text-sm font-bold text-muted">
        <Stepper value={step.sets} min={1} max={12} unit="set" onChange={(sets) => updateRoutineExercise(step.id, { sets })} />
        {!timed && (
          <Stepper value={step.reps} min={1} max={50} unit="rep" onChange={(reps) => updateRoutineExercise(step.id, { reps })} />
        )}
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title={step.exercise.name}>
        <SheetButton
          disabled={last && step.superset === null}
          onClick={() => toggleRoutineSuperset(step.id).then(() => setMenu(false))}
        >
          {step.superset !== null ? "Remove from superset" : "Superset with next exercise"}
        </SheetButton>
        <SheetButton disabled={first} onClick={() => moveRoutineExercise(step.id, -1).then(() => setMenu(false))}>
          Move up
        </SheetButton>
        <SheetButton disabled={last} onClick={() => moveRoutineExercise(step.id, 1).then(() => setMenu(false))}>
          Move down
        </SheetButton>
        <SheetButton
          danger
          onClick={() => {
            setMenu(false);
            removeRoutineExercise(step.id);
          }}
        >
          Remove from routine
        </SheetButton>
      </Sheet>
    </li>
  );
}

/** − 3 sets + : two fit side by side. A null value (no rep target) shows
 *  "– reps" and starts at 8 on the first tap. */
function Stepper({
  value,
  min,
  max,
  unit,
  onChange,
}: {
  value: number | null;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const step = (by: number) => onChange(Math.min(max, Math.max(min, (value ?? (unit === "rep" ? 8 - by : min)) + by)));
  return (
    <span className="flex items-center gap-1">
      <button aria-label={`Fewer ${unit}s`} onClick={() => step(-1)} className="grid size-10 place-items-center rounded-full bg-blush text-pink">
        <MinusIcon className="size-4" />
      </button>
      <span className="min-w-14 text-center text-ink">
        <b className="font-black">{value ?? "–"}</b> {value === 1 ? unit : `${unit}s`}
      </span>
      <button aria-label={`More ${unit}s`} onClick={() => step(1)} className="grid size-10 place-items-center rounded-full bg-blush text-pink">
        <PlusIcon className="size-4" />
      </button>
    </span>
  );
}
