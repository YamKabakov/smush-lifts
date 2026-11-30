"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/icons";
import { Card, PageTitle, SectionTitle } from "@/components/ui";
import { getSetting, setSetting } from "@/lib/settings";
import { useQuery } from "@/lib/store";

export default function Settings() {
  const weeklyGoal = useQuery(() => getSetting("weeklyGoal"), []);
  const persisted = usePersisted();

  const change = (by: number) => {
    if (weeklyGoal === undefined) return;
    const next = Math.min(7, Math.max(1, weeklyGoal + by));
    if (next !== weeklyGoal) void setSetting("weeklyGoal", next);
  };

  return (
    <>
      <Link href="/" className="-ms-1 inline-flex min-h-11 items-center gap-1 font-bold text-pink">
        <ChevronIcon className="size-5 rotate-180" />
        Home
      </Link>
      <PageTitle>Settings</PageTitle>

      <SectionTitle>Weekly goal</SectionTitle>
      <Card className="flex items-center justify-between gap-4">
        <div>
          <p className="font-extrabold">Workouts per week</p>
          <p className="text-sm text-muted">Your streak counts the weeks you hit it.</p>
        </div>
        <div className="flex items-center gap-3">
          <StepButton label="One fewer" onClick={() => change(-1)} disabled={weeklyGoal === 1}>
            <MinusIcon className="size-5" />
          </StepButton>
          <output className="w-6 text-center text-2xl font-black" aria-live="polite">
            {weeklyGoal ?? "–"}
          </output>
          <StepButton label="One more" onClick={() => change(1)} disabled={weeklyGoal === 7}>
            <PlusIcon className="size-5" />
          </StepButton>
        </div>
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card className="flex flex-col gap-1">
        <p className="font-extrabold">Stored only on this phone</p>
        <p className="text-sm text-muted">
          {persisted === undefined
            ? "Checking storage…"
            : persisted
              ? "Protected storage is on: iOS won't clear it to free space."
              : "Open the app from your home screen to protect your storage."}
        </p>
        <p className="pt-1 text-sm text-muted">Backup and restore arrive with workout logging.</p>
      </Card>
    </>
  );
}

function StepButton({
  label,
  ...props
}: { label: string } & React.ComponentProps<"button">) {
  return (
    <button
      aria-label={label}
      className="grid size-11 place-items-center rounded-full bg-ground text-pink shadow-card active:scale-95 disabled:opacity-40"
      {...props}
    />
  );
}

function usePersisted() {
  const [persisted, setPersisted] = useState<boolean>();
  useEffect(() => {
    const check = navigator.storage?.persisted?.() ?? Promise.resolve(false);
    check.then(setPersisted, () => setPersisted(false));
  }, []);
  return persisted;
}
