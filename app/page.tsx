"use client";

import Link from "next/link";
import { GoalRing } from "@/components/goal-ring";
import { GearIcon } from "@/components/icons";
import { InstallHint } from "@/components/install-hint";
import { Card, EmptyState, PrimaryButton, SectionTitle } from "@/components/ui";
import { getSetting } from "@/lib/settings";
import { useQuery } from "@/lib/store";

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const weeklyGoal = useQuery(() => getSetting("weeklyGoal"), []);
  const hello = greeting(new Date().getHours());

  return (
    <>
      <header className="flex items-start justify-between gap-4 pb-5">
        <div>
          <p className="font-bold text-muted">{hello},</p>
          <h1 className="text-[2.25rem] leading-tight font-black tracking-tight">
            Smush<span className="text-pink-bright">.</span>
          </h1>
        </div>
        <Link
          href="/settings/"
          aria-label="Settings"
          className="-me-2 grid size-11 place-items-center rounded-full text-muted active:bg-blush"
        >
          <GearIcon className="size-6" />
        </Link>
      </header>

      <InstallHint />

      <PrimaryButton disabled>Start workout</PrimaryButton>
      <p className="pt-2 text-center text-sm text-muted">Workout logging arrives in the next update.</p>

      <SectionTitle>This week</SectionTitle>
      <Card className="flex items-center gap-4">
        {weeklyGoal !== undefined && <GoalRing done={0} goal={weeklyGoal} />}
        <div>
          <p className="text-lg font-extrabold">0 of {weeklyGoal ?? "–"} workouts</p>
          <p className="text-muted">Hit your goal every week to build a streak.</p>
        </div>
      </Card>

      <SectionTitle>Routines</SectionTitle>
      <Card>
        <EmptyState title="No routines yet">Save a workout as a routine to start it again in one tap.</EmptyState>
      </Card>
    </>
  );
}
