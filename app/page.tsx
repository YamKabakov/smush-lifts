"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import duchess from "@/assets/mascot/base.webp";
import { GoalRing } from "@/components/goal-ring";
import { ChevronIcon, GearIcon, PlayIcon, PlusIcon } from "@/components/icons";
import { InstallHint } from "@/components/install-hint";
import { Card, EmptyState, PrimaryButton, SectionTitle } from "@/components/ui";
import { createRoutine, listRoutines } from "@/lib/routines";
import { getSetting } from "@/lib/settings";
import { useQuery } from "@/lib/store";
import { activeWorkout, listWorkouts, startWorkout, workoutsThisWeek } from "@/lib/workouts";

const BACKUP_EVERY = 14 * 24 * 60 * 60 * 1000;

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const router = useRouter();
  const data = useQuery(
    () => ({
      goal: getSetting("weeklyGoal"),
      done: workoutsThisWeek(),
      running: activeWorkout(),
      routines: listRoutines(),
      backupDue: (() => {
        const last = getSetting("lastBackupAt");
        return listWorkouts().length > 0 && (last === null || Date.now() - last > BACKUP_EVERY);
      })(),
    }),
    [],
  );
  const hello = greeting(new Date().getHours());

  const start = async (routineId?: number) => {
    await startWorkout(routineId);
    router.push("/workout/");
  };

  const newRoutine = async () => {
    const id = await createRoutine("New routine");
    router.push(`/routines/view/?id=${id}`);
  };

  return (
    <>
      <header className="relative flex items-end justify-between gap-2 pb-5">
        <div className="pb-2">
          <p className="font-bold text-muted">{hello},</p>
          <h1 className="text-[2.25rem] leading-tight font-black tracking-tight">
            Smush<span className="text-pink-bright">.</span>
          </h1>
        </div>
        <Image src={duchess} alt="Duchess" priority className="me-10 h-28 w-auto" />
        <Link
          href="/settings/"
          aria-label="Settings"
          className="absolute -top-1 -right-2 grid size-11 place-items-center rounded-full text-muted active:bg-blush"
        >
          <GearIcon className="size-6" />
        </Link>
      </header>

      <InstallHint />

      {data?.backupDue && (
        <Link href="/settings/" className="mb-4 flex items-center gap-3 rounded-card border-2 border-pink-soft p-4">
          <span className="flex-1">
            <b className="block font-extrabold">Time for a backup</b>
            <span className="text-sm text-muted">Your workouts live only on this phone. One tap saves a copy.</span>
          </span>
          <ChevronIcon className="size-5 text-pink" />
        </Link>
      )}

      {data?.running ? (
        <PrimaryButton onClick={() => router.push("/workout/")}>
          <PlayIcon className="size-5" />
          Resume {data.running.name}
        </PrimaryButton>
      ) : (
        <PrimaryButton onClick={() => start()}>Start empty workout</PrimaryButton>
      )}

      <SectionTitle>This week</SectionTitle>
      {data && (
        <Card className="flex items-center gap-4">
          <GoalRing done={data.done} goal={data.goal} />
          <div>
            <p className="text-lg font-extrabold">
              {data.done} of {data.goal} workouts
            </p>
            <p className="text-muted">
              {data.done >= data.goal ? "Goal hit. Duchess is proud of you." : "Hit your goal every week to build a streak."}
            </p>
          </div>
        </Card>
      )}

      <div className="flex items-end justify-between">
        <SectionTitle>Routines</SectionTitle>
        <button onClick={newRoutine} className="-me-2 flex min-h-11 items-center gap-1 px-2 font-extrabold text-pink">
          <PlusIcon className="size-5" />
          New
        </button>
      </div>

      {data && data.routines.length === 0 && (
        <Card>
          <EmptyState title="No routines yet">
            Create one, or finish a workout and save it as a routine to start it again in one tap.
          </EmptyState>
        </Card>
      )}

      <ul className="flex flex-col gap-3">
        {data?.routines.map((routine) => (
          <li key={routine.id} className="flex items-center gap-2 rounded-card bg-blush p-2 ps-4">
            <Link href={`/routines/view/?id=${routine.id}`} className="min-w-0 flex-1 py-2">
              <p className="truncate text-lg font-extrabold">{routine.name}</p>
              <p className="truncate text-sm text-muted">
                {routine.exercises.length ? routine.exercises.map((e) => e.exercise.name).join(", ") : "No exercises yet"}
              </p>
            </Link>
            <button
              onClick={() => start(routine.id)}
              disabled={!routine.exercises.length || Boolean(data.running)}
              aria-label={`Start ${routine.name}`}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-pink text-white shadow-card disabled:opacity-40"
            >
              <PlayIcon className="size-5" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
