"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDialogs } from "@/components/dialogs";
import { EditableTitle } from "@/components/editable-title";
import { RecordToastProvider } from "@/components/record-toast";
import { ChevronDownIcon } from "@/components/icons";
import { EmptyState, PrimaryButton } from "@/components/ui";
import { WorkoutEditor } from "@/components/workout-editor";
import { celebrateFinish } from "@/lib/celebrate";
import { clock } from "@/lib/format";
import { useQuery } from "@/lib/store";
import {
  activeWorkout,
  deleteWorkout,
  finishWorkout,
  getWorkout,
  listWorkouts,
  startWorkout,
  updateWorkout,
} from "@/lib/workouts";

/**
 * The workout in progress, full screen. The chevron at the top left tucks it
 * away (it keeps running; the pink bar brings it back). Finish ends it.
 */
export default function WorkoutPage() {
  const router = useRouter();
  const { confirm } = useDialogs();
  const data = useQuery(() => {
    const active = activeWorkout();
    return { workout: active ? getWorkout(active.id) : null, finished: listWorkouts().length };
  }, []);

  if (data === undefined) return null;
  const { workout } = data;
  if (workout === null) {
    return (
      <>
        <EmptyState title="No workout in progress">Start one here, or from a routine on Home.</EmptyState>
        <PrimaryButton onClick={() => startWorkout()}>Start an empty workout</PrimaryButton>
      </>
    );
  }

  const finish = async () => {
    const unticked = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    const ok = await confirm({
      title: "Finish workout?",
      message: unticked
        ? `${unticked} unticked ${unticked === 1 ? "set" : "sets"} will be left out.`
        : "Nice. It goes into your history.",
      action: "Finish workout",
      cancel: "Keep going",
    });
    if (!ok) return;
    if ((await finishWorkout(workout.id)) === "empty") {
      const discard = await confirm({
        title: "Nothing ticked yet",
        message: "Tick the sets you did before finishing, or discard this workout.",
        action: "Discard workout",
        cancel: "Keep going",
        danger: true,
      });
      if (discard) {
        await deleteWorkout(workout.id);
        router.replace("/");
      }
      return;
    }
    await celebrateFinish(workout.id);
    router.replace(`/history/view/?id=${workout.id}&finished=1`);
  };

  const discard = async () => {
    const ok = await confirm({
      title: "Discard workout?",
      message: "Everything logged in it is deleted.",
      action: "Discard workout",
      cancel: "Keep going",
      danger: true,
    });
    if (!ok) return;
    await deleteWorkout(workout.id);
    router.replace("/");
  };

  return (
    <>
      <header className="sticky top-0 z-20 -mx-5 -mt-5 mb-4 flex items-center gap-2 border-b border-rule bg-ground/95 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 backdrop-blur">
        <button onClick={() => router.push("/")} aria-label="Minimize workout" className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-blush">
          <ChevronDownIcon className="size-7" />
        </button>
        <div className="min-w-0 flex-1">
          <EditableTitle small what="workout" value={workout.name} onSave={(name) => updateWorkout(workout.id, { name })} />
          <Elapsed since={workout.startedAt} />
        </div>
        <button onClick={finish} className="min-h-11 shrink-0 rounded-full bg-pink px-5 font-extrabold text-white shadow-card active:bg-pink-deep">
          Finish
        </button>
      </header>

      <RecordToastProvider>
        <WorkoutEditor workout={workout} tips={data.finished < 3} />
      </RecordToastProvider>

      <button onClick={discard} className="mt-6 min-h-12 w-full font-bold text-red">
        Discard workout
      </button>
    </>
  );
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <p className="text-sm font-bold text-muted tabular-nums">{clock(Math.max(0, (now - since) / 1000))}</p>;
}
