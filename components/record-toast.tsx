"use client";

import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import crown from "@/assets/mascot/pr.webp";
import type { PersonalRecord } from "@/lib/progress";

type Shown = { exercise: string; records: PersonalRecord[]; key: number };

const Context = createContext<(exercise: string, records: PersonalRecord[]) => void>(() => {});

/** Called by a set row the moment a ticked set beats a record. */
export function useCelebrateRecord() {
  return useContext(Context);
}

/** Crowned Duchess pops up from the bottom for a few seconds when she sets
 *  a personal record mid-workout. Tap to dismiss. */
export function RecordToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const celebrate = useCallback(
    (exercise: string, records: PersonalRecord[]) => setShown({ exercise, records, key: Date.now() }),
    [],
  );

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), 4000);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <Context.Provider value={celebrate}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md">
        {shown && (
          <button
            key={shown.key}
            onClick={() => setShown(null)}
            className="pointer-events-auto flex w-full animate-[sheet-up_250ms_ease-out] items-center gap-3 rounded-card bg-ground p-3 text-start shadow-2xl ring-2 ring-pink"
          >
            <Image src={crown} alt="" className="h-20 w-auto shrink-0" />
            <span className="min-w-0">
              <span className="block text-lg font-black text-pink">New record!</span>
              <span className="block truncate font-bold">{shown.exercise}</span>
              {shown.records.map((r) => (
                <span key={r.kind} className="block text-sm text-muted">
                  {r.label}: <b className="text-ink">{r.display}</b>
                </span>
              ))}
            </span>
          </button>
        )}
      </div>
    </Context.Provider>
  );
}
