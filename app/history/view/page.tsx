"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import party from "@/assets/mascot/party.webp";
import crown from "@/assets/mascot/pr.webp";
import proud from "@/assets/mascot/streak.webp";
import { useDialogs } from "@/components/dialogs";
import { EditableTitle } from "@/components/editable-title";
import { CrownIcon, PencilIcon } from "@/components/icons";
import { BackLink, EmptyState, PrimaryButton, SoftButton } from "@/components/ui";
import { WorkoutEditor } from "@/components/workout-editor";
import { WorkoutSummary } from "@/components/workout-summary";
import { noteText } from "@/lib/celebrate";
import { count, day, duration, lbs, timeOfDay } from "@/lib/format";
import { findNote } from "@/lib/notes";
import { musclesWorked, weeklyStreak, workoutRecords } from "@/lib/progress";
import { getSetting } from "@/lib/settings";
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
  const data = useQuery(() => {
    const workout = getWorkout(id);
    return workout
      ? {
          workout,
          records: workoutRecords(workout),
          muscles: musclesWorked(workout),
          weeks: weeklyStreak(getSetting("weeklyGoal")).current,
        }
      : null;
  }, [id]);
  const [editing, setEditing] = useState(false);

  if (data === undefined) return null;
  if (data === null) return <EmptyState title="Workout not found">It may have been deleted.</EmptyState>;
  const { workout, records, muscles } = data;
  const note = findNote(workout.yamNote);
  const mascot = note?.kind === "pr" || (!note && records.length) ? crown : note?.kind === "streak" || note?.kind === "goal" ? proud : party;
  const headline =
    note?.kind === "streak" ? `${data.weeks}-week streak!` : note?.kind === "goal" ? "Weekly goal hit!" : records.length ? "New records!" : "Workout done!";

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
          <Image src={mascot} alt="" className="h-24 w-auto" priority />
          <div>
            <p className="text-xl font-black">{headline}</p>
            <p className="text-muted">Saved to your history.</p>
          </div>
        </div>
      )}

      {note && !editing && (
        <figure className="my-3 rounded-card border-2 border-pink-soft p-4">
          <blockquote className="text-lg font-bold">“{noteText(note.text, data.weeks)}”</blockquote>
          <figcaption className="pt-1 text-sm font-extrabold text-pink">— Yam</figcaption>
        </figure>
      )}

      <div className="pt-2">
        {editing ? (
          <EditableTitle what="workout" value={workout.name} onSave={(name) => updateWorkout(workout.id, { name })} />
        ) : (
          <h1 className="text-[1.75rem] leading-tight font-black tracking-tight">{workout.name}</h1>
        )}
      </div>
      {editing && <WhenEditor workout={workout} />}
      <p className="pb-4 font-bold text-muted">
        {day(workout.startedAt)}, {timeOfDay(workout.startedAt)}
        {workout.endedAt && ` · ${duration(workout.endedAt - workout.startedAt)}`}
        {volume > 0 && ` · ${lbs(volume)}`} · {count(setCount, "set")}
      </p>

      {!editing && records.length > 0 && (
        <section className="mb-4 rounded-card bg-blush p-4">
          <h2 className="flex items-center gap-1.5 pb-2 font-extrabold">
            <CrownIcon className="size-5 text-pink" />
            {count(records.length, "record")}
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {records.map((r) => (
              <li key={`${r.setId}${r.kind}`}>
                <b>{r.exercise}</b> · {r.label.toLowerCase()} <b className="text-pink">{r.display}</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!editing && muscles.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {muscles.map((m) => (
            <span key={m.group} className="rounded-full bg-blush px-3 py-1 text-sm font-bold">
              {m.label} <span className="text-muted">· {count(m.sets, "set")}</span>
            </span>
          ))}
        </div>
      )}

      {editing ? (
        <WorkoutEditor workout={workout} />
      ) : (
        <WorkoutSummary workout={workout} recordSets={new Set(records.map((r) => r.setId))} />
      )}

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

/** Start time and length, for a workout logged after the fact or a timer
 *  left running. Changing the start keeps the length. */
function WhenEditor({ workout }: { workout: { id: number; startedAt: number; endedAt: number | null } }) {
  const length = Math.round(((workout.endedAt ?? workout.startedAt) - workout.startedAt) / 60000);
  const local = (ms: number) => {
    const d = new Date(ms);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };
  return (
    <div className="grid grid-cols-[1fr_7rem] gap-3 py-3">
      <label className="flex flex-col gap-1 text-sm font-extrabold text-muted">
        Started
        <input
          type="datetime-local"
          defaultValue={local(workout.startedAt)}
          onChange={(event) => {
            const start = new Date(event.target.value).getTime();
            if (Number.isFinite(start)) updateWorkout(workout.id, { startedAt: start, endedAt: start + length * 60000 });
          }}
          className="min-h-12 rounded-2xl bg-blush px-3 text-base font-bold text-ink outline-none focus:ring-2 focus:ring-pink"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-extrabold text-muted">
        Minutes
        <input
          inputMode="numeric"
          defaultValue={length}
          onBlur={(event) => {
            const minutes = Number.parseInt(event.target.value, 10);
            if (minutes > 0) updateWorkout(workout.id, { endedAt: workout.startedAt + minutes * 60000 });
          }}
          className="min-h-12 rounded-2xl bg-blush px-3 text-center text-base font-bold text-ink outline-none focus:ring-2 focus:ring-pink"
        />
      </label>
    </div>
  );
}
