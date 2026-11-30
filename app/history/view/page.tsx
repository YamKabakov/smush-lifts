"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import party from "@/assets/mascot/party.webp";
import { BackLink, EmptyState, SoftButton } from "@/components/ui";
import { WorkoutEditor } from "@/components/workout-editor";
import { count, day, duration, lbs, timeOfDay } from "@/lib/format";
import { saveWorkoutAsRoutine } from "@/lib/routines";
import { useQuery } from "@/lib/store";
import { deleteWorkout, getWorkout, updateWorkout, volumeOf } from "@/lib/workouts";

export default function WorkoutDetailPage() {
  return (
    <Suspense>
      <WorkoutDetail />
    </Suspense>
  );
}

function WorkoutDetail() {
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const justFinished = params.get("finished") === "1";
  const router = useRouter();
  const workout = useQuery(() => getWorkout(id), [id]);

  if (workout === undefined) return null;
  if (workout === null) return <EmptyState title="Workout not found">It may have been deleted.</EmptyState>;

  const done = workout.exercises.flatMap((e) => (e.exercise.kind === "weight" ? e.sets : []));
  const volume = volumeOf(done);
  const setCount = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  return (
    <>
      <BackLink href={justFinished ? "/" : "/history/"}>{justFinished ? "Home" : "History"}</BackLink>

      {justFinished && (
        <div className="mb-4 flex items-center gap-3 rounded-card bg-blush p-4">
          <Image src={party} alt="" className="h-24 w-auto" priority />
          <div>
            <p className="text-xl font-black">Workout done!</p>
            <p className="text-muted">Saved to your history. Nice work, Smush.</p>
          </div>
        </div>
      )}

      <input
        key={workout.name}
        defaultValue={workout.name}
        aria-label="Workout name"
        onBlur={(event) => {
          const name = event.target.value.trim();
          if (name && name !== workout.name) updateWorkout(workout.id, { name });
        }}
        className="w-full bg-transparent pt-1 text-[1.75rem] leading-tight font-black tracking-tight outline-none"
      />
      <p className="pb-4 font-bold text-muted">
        {day(workout.startedAt)}, {timeOfDay(workout.startedAt)}
        {workout.endedAt && ` · ${duration(workout.endedAt - workout.startedAt)}`}
        {volume > 0 && ` · ${lbs(volume)}`} · {count(setCount, "set")}
      </p>

      <WorkoutEditor workout={workout} />

      <div className="flex flex-col gap-3 pt-6">
        {!workout.routineId && (
          <SoftButton
            onClick={async () => {
              const name = prompt("Name the routine", workout.name);
              if (name === null) return;
              const routineId = await saveWorkoutAsRoutine(workout.id, name);
              router.push(`/routines/view/?id=${routineId}`);
            }}
          >
            Save as routine
          </SoftButton>
        )}
        <button
          onClick={async () => {
            if (!confirm("Delete this workout from your history? This can't be undone.")) return;
            await deleteWorkout(workout.id);
            router.replace("/history/");
          }}
          className="min-h-12 font-bold text-red"
        >
          Delete workout
        </button>
      </div>
    </>
  );
}
