"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState, PrimaryButton } from "@/components/ui";
import { WorkoutEditor } from "@/components/workout-editor";
import { clock } from "@/lib/format";
import { useQuery } from "@/lib/store";
import { activeWorkout, deleteWorkout, finishWorkout, getWorkout, startWorkout, updateWorkout } from "@/lib/workouts";

/** The workout in progress. Full screen, no tab bar: the gym is no place to
 *  wander off into the history tab by accident. */
export default function WorkoutPage() {
  const router = useRouter();
  const workout = useQuery(() => {
    const active = activeWorkout();
    return active ? getWorkout(active.id) : null;
  }, []);

  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <>
        <EmptyState title="No workout in progress">Start one from Home, or right here.</EmptyState>
        <PrimaryButton onClick={() => startWorkout()}>Start an empty workout</PrimaryButton>
      </>
    );
  }

  const finish = async () => {
    if (!confirm("Finish this workout? Sets you didn't tick will be removed.")) return;
    const result = await finishWorkout(workout.id);
    if (result === "empty") {
      if (confirm("Nothing is ticked yet, so there's nothing to save. Discard this workout?")) {
        await deleteWorkout(workout.id);
        router.replace("/");
      }
      return;
    }
    router.replace(`/history/view/?id=${workout.id}&finished=1`);
  };

  const discard = async () => {
    if (!confirm("Discard this workout? Everything in it will be deleted.")) return;
    await deleteWorkout(workout.id);
    router.replace("/");
  };

  return (
    <>
      <header className="sticky top-0 z-20 -mx-5 mb-4 flex items-center gap-3 border-b border-rule bg-ground/95 px-5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 backdrop-blur">
        <div className="min-w-0 flex-1">
          <input
            key={workout.name}
            defaultValue={workout.name}
            aria-label="Workout name"
            onBlur={(event) => {
              const name = event.target.value.trim();
              if (name && name !== workout.name) updateWorkout(workout.id, { name });
            }}
            className="w-full truncate bg-transparent text-xl font-black outline-none"
          />
          <Elapsed since={workout.startedAt} />
        </div>
        <button onClick={finish} className="min-h-11 rounded-full bg-pink px-5 font-extrabold text-white shadow-card active:bg-pink-deep">
          Finish
        </button>
      </header>

      <WorkoutEditor workout={workout} />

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
