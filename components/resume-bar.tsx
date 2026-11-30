"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@/lib/store";
import { activeWorkout } from "@/lib/workouts";
import { PlayIcon } from "./icons";

/** While a workout is running, a bar above the tab bar takes her back to
 *  it from anywhere else in the app. */
export function ResumeBar() {
  const pathname = usePathname();
  const workout = useQuery(() => activeWorkout(), []);
  // Home has its own big Resume button.
  if (!workout || pathname.startsWith("/workout") || pathname === "/") return null;

  return (
    <Link
      href="/workout/"
      className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto flex min-h-14 max-w-md items-center gap-3 rounded-2xl bg-pink px-4 font-extrabold text-white shadow-card"
    >
      <PlayIcon className="size-5" />
      <span className="min-w-0 flex-1 truncate">{workout.name}</span>
      <span className="text-sm opacity-90">Resume</span>
    </Link>
  );
}
