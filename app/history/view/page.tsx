"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import party from "@/assets/mascot/party.webp";
import { useDialogs } from "@/components/dialogs";
import { EditableTitle } from "@/components/editable-title";
import { PencilIcon } from "@/components/icons";
import { BackLink, EmptyState, PrimaryButton, SoftButton } from "@/components/ui";
import { WorkoutEditor } from "@/components/workout-editor";
import { WorkoutSummary } from "@/components/workout-summary";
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

/**
 * A finished workout. Read-only by default, so a past session can't be
 * changed by a stray tap; "Edit" turns on the same editor as a live workout.
 * Straight after finishing it doubles as the celebration screen.
 */
function WorkoutDetail() {
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const justFinished = params.get("finished") === "1";
  const router = useRouter();
  const { confirm, prompt } = useDialogs();
  const workout = useQuery(() => getWorkout(id), [id]);
  const [editing, setEditing] = useState(false);

  if (workout === undefined) return null;
  if (workout === null) return <EmptyState title="Workout not found">It may have been deleted.</EmptyState>;

  const volume = volumeOf(workout.exercises.flatMap((e) => (e.exercise.kind === "weight" ? e.sets : [])));
  const setCount = workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

  const saveAsRoutine = async () => {
    const name = await prompt({ title: "Save as routine", initial: workout.name, action: "Save routine" });
    if (!name) return;
    const routineId = await saveWorkoutAsRoutine(workout.id, name);
    router.push(`/routines/view/?id=${routineId}`);
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Delete this workout?",
      message: "It's removed from your history for good.",
      action: "Delete workout",
      danger: true,
    });
    if (!ok) return;
    await deleteWorkout(workout.id);
    router.replace("/history/");
  };

  return (
    <>
      <div className="flex items-center justify-between">
        <BackLink href={justFinished ? "/" : "/history/"}>{justFinished ? "Home" : "History"}</BackLink>
        {editing ? (
          <button onClick={() => setEditing(false)} className="min-h-11 rounded-full bg-pink px-5 font-extrabold text-white">
            Done
          </button>
        ) : (
          <button onClick={() => setEditing(true)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-blush px-4 font-extrabold text-pink">
            <PencilIcon className="size-4" />
            Edit
          </button>
        )}
      </div>

      {justFinished && !editing && (
        <div className="my-3 flex items-center gap-3 rounded-card bg-blush p-4">
          <Image src={party} alt="" className="h-24 w-auto" priority />
          <div>
            <p className="text-xl font-black">Workout done!</p>
            <p className="text-muted">Saved to your history. Nice work, Smush.</p>
          </div>
        </div>
      )}

      <div className="pt-2">
        {editing ? (
          <EditableTitle what="workout" value={workout.name} onSave={(name) => updateWorkout(workout.id, { name })} />
        ) : (
          <h1 className="text-[1.75rem] leading-tight font-black tracking-tight">{workout.name}</h1>
        )}
      </div>
      <p className="pb-4 font-bold text-muted">
        {day(workout.startedAt)}, {timeOfDay(workout.startedAt)}
        {workout.endedAt && ` · ${duration(workout.endedAt - workout.startedAt)}`}
        {volume > 0 && ` · ${lbs(volume)}`} · {count(setCount, "set")}
      </p>

      {editing ? <WorkoutEditor workout={workout} /> : <WorkoutSummary workout={workout} />}

      {!editing && (
        <div className="flex flex-col gap-3 pt-6">
          {justFinished && <PrimaryButton onClick={() => router.replace("/")}>Done</PrimaryButton>}
          {!workout.routineId && <SoftButton onClick={saveAsRoutine}>Save as routine</SoftButton>}
        </div>
      )}
      {editing && (
        <button onClick={remove} className="mt-6 min-h-12 w-full font-bold text-red">
          Delete workout
        </button>
      )}
    </>
  );
}
