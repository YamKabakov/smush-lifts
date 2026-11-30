"use client";

import { useEffect, useState, type ReactNode } from "react";
import { startDatabase } from "@/lib/store";

/**
 * Nothing on screen reads before the database has been read off the phone
 * and opened, so every page below can treat it as simply there. That takes
 * a fraction of a second, once per launch.
 */
export function DatabaseGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"opening" | "open" | Error>("opening");

  useEffect(() => {
    startDatabase().then(
      () => setState("open"),
      (error: unknown) => setState(error instanceof Error ? error : new Error(String(error))),
    );
  }, []);

  if (state === "open") return <>{children}</>;
  if (state === "opening") return null;
  return (
    <div className="flex flex-col gap-2 py-16 text-center">
      <p className="font-extrabold text-red">Couldn&apos;t open your workouts</p>
      <p className="text-sm text-muted">{state.message}</p>
    </div>
  );
}
