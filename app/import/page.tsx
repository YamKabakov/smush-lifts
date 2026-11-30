"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ExercisePicker } from "@/components/exercise-picker";
import { ExerciseThumb } from "@/components/exercise-thumb";
import { Sheet, SheetButton } from "@/components/sheet";
import { BackLink, Card, PageTitle, PrimaryButton, SectionTitle, SoftButton } from "@/components/ui";
import { getExercise } from "@/lib/exercises";
import { count, day } from "@/lib/format";
import { HevyFormatError, exerciseMatches, importHevy, parseHevy, type HevyWorkout } from "@/lib/hevy";

type Row = ReturnType<typeof exerciseMatches>[number];

/**
 * Brings her Hevy history in. Three steps: pick the export, check how each
 * Hevy exercise was matched (fix any), import.
 */
export default function ImportPage() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [workouts, setWorkouts] = useState<HevyWorkout[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ imported: number; skipped: number } | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);

  const read = async (file: File) => {
    setError(null);
    try {
      const parsed = parseHevy(await file.text());
      if (!parsed.length) return setError("No workouts found in that file.");
      setWorkouts(parsed);
      setRows(exerciseMatches(parsed));
    } catch (e) {
      setError(e instanceof HevyFormatError ? e.message : "Couldn't read that file.");
    }
  };

  const setMatch = (title: string, exerciseId: string | null) =>
    setRows((rs) => rs.map((r) => (r.title === title ? { ...r, exerciseId, confidence: exerciseId ? "exact" : "none" } : r)));

  if (done) {
    return (
      <>
        <PageTitle>Imported</PageTitle>
        <Card className="flex flex-col gap-2">
          <p className="text-lg font-extrabold">{count(done.imported, "workout")} brought over from Hevy.</p>
          {done.skipped > 0 && <p className="text-muted">{count(done.skipped, "workout")} were already here and were skipped.</p>}
        </Card>
        <PrimaryButton className="mt-4" onClick={() => router.push("/history/")}>
          See your history
        </PrimaryButton>
      </>
    );
  }

  const guesses = rows.filter((r) => r.confidence === "guess").length;
  const unmatched = rows.filter((r) => !r.exerciseId).length;

  return (
    <>
      <BackLink href="/settings/">Settings</BackLink>
      <PageTitle>Import from Hevy</PageTitle>

      {!workouts && (
        <Card className="flex flex-col gap-3">
          <ol className="flex list-decimal flex-col gap-1 ps-5 text-muted">
            <li>
              In Hevy: <b className="text-ink">Profile → Settings → Export &amp; Import Data → Export Workouts</b>.
            </li>
            <li>Save the CSV to Files (or open it from the email Hevy sends).</li>
            <li>Pick it here.</li>
          </ol>
          <PrimaryButton onClick={() => input.current?.click()}>Choose the Hevy file</PrimaryButton>
          {error && <p className="font-bold text-red">{error}</p>}
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) read(file);
            }}
          />
        </Card>
      )}

      {workouts && (
        <>
          <Card>
            <p className="text-lg font-extrabold">{count(workouts.length, "workout")}</p>
            <p className="text-muted">
              {day(workouts[0].start)} to {day(workouts[workouts.length - 1].start)} · {count(rows.length, "exercise")}
            </p>
          </Card>

          <SectionTitle>Check the exercises</SectionTitle>
          <p className="px-1 pb-3 text-sm text-muted">
            {guesses > 0 && <>{count(guesses, "best guess")} marked to check. </>}
            {unmatched > 0 && <>{count(unmatched, "exercise")} will be added as your own. </>}
            Tap any to change it.
          </p>
          <ul className="flex flex-col gap-2">
            {rows.map((r) => {
              const exercise = r.exerciseId ? getExercise(r.exerciseId) : null;
              return (
                <li key={r.title}>
                  <button
                    onClick={() => setChanging(r.title)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-3 text-start ${r.confidence === "guess" ? "bg-pink-soft" : "bg-blush"}`}
                  >
                    {exercise ? (
                      <ExerciseThumb exercise={exercise} size="size-11" />
                    ) : (
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ground text-lg font-black text-pink">+</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-muted">
                        Hevy: {r.title} · {r.times}×
                      </span>
                      <span className="block truncate font-extrabold">{exercise ? exercise.name : "Add as my own exercise"}</span>
                    </span>
                    {r.confidence === "guess" && <span className="shrink-0 rounded-full bg-ground px-2 py-0.5 text-xs font-extrabold text-pink">Check</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-3 pt-6">
            <PrimaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setDone(await importHevy(workouts, Object.fromEntries(rows.map((r) => [r.title, r.exerciseId]))));
              }}
            >
              {busy ? "Importing…" : `Import ${count(workouts.length, "workout")}`}
            </PrimaryButton>
            <SoftButton onClick={() => setWorkouts(null)} disabled={busy}>
              Choose a different file
            </SoftButton>
          </div>

          <Sheet open={changing !== null} onClose={() => setChanging(null)} title={changing ?? ""}>
            <SheetButton
              onClick={() => {
                setPicking(changing);
                setChanging(null);
              }}
            >
              Choose a library exercise
            </SheetButton>
            <SheetButton
              onClick={() => {
                if (changing) setMatch(changing, null);
                setChanging(null);
              }}
            >
              Add as my own exercise
            </SheetButton>
          </Sheet>
          <ExercisePicker
            single
            open={picking !== null}
            onClose={() => setPicking(null)}
            onPick={(ids) => picking && setMatch(picking, ids[0] ?? null)}
          />
        </>
      )}
    </>
  );
}
