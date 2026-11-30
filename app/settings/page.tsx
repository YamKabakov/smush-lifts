"use client";

import { useEffect, useRef, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { BackLink, Card, PageTitle, SectionTitle, SoftButton } from "@/components/ui";
import { readBackup, restoreBackup, shareBackup } from "@/lib/backup";
import { day } from "@/lib/format";
import { countSavedPhotos, saveAllPhotos } from "@/lib/photos-offline";
import { getSetting, setSetting } from "@/lib/settings";
import { useQuery } from "@/lib/store";

export default function Settings() {
  const weeklyGoal = useQuery(() => getSetting("weeklyGoal"), []);
  const lastBackup = useQuery(() => getSetting("lastBackupAt"), []);
  const persisted = usePersisted();

  const change = (by: number) => {
    if (weeklyGoal === undefined) return;
    const next = Math.min(7, Math.max(1, weeklyGoal + by));
    if (next !== weeklyGoal) void setSetting("weeklyGoal", next);
  };

  return (
    <>
      <BackLink href="/">Home</BackLink>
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

      <SectionTitle>Backup</SectionTitle>
      <Card className="flex flex-col gap-3">
        <div>
          <p className="font-extrabold">Your workouts live only on this phone</p>
          <p className="text-sm text-muted">
            {lastBackup ? `Last backup: ${day(lastBackup)}.` : "No backup yet."} Save a copy to iCloud Drive or Files
            now and then.
          </p>
        </div>
        <BackupButton />
        <RestoreButton />
      </Card>

      <SectionTitle>Offline</SectionTitle>
      <Card className="flex flex-col gap-3">
        <div>
          <p className="font-extrabold">Exercise photos</p>
          <p className="text-sm text-muted">
            Photos are saved as you look at them. Download them all (about 17 MB) to see every exercise with no signal.
          </p>
        </div>
        <PhotosButton />
        <p className="text-sm text-muted">
          {persisted === undefined
            ? "Checking storage…"
            : persisted
              ? "Protected storage is on: iOS won't clear your data to free space."
              : "Open the app from your home screen to protect your storage."}
        </p>
      </Card>
    </>
  );
}

function BackupButton() {
  const [state, setState] = useState<"idle" | "busy" | "done" | Error>("idle");
  return (
    <>
      <SoftButton
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          try {
            setState((await shareBackup()) ? "done" : "idle");
          } catch (error) {
            setState(error instanceof Error ? error : new Error(String(error)));
          }
        }}
      >
        {state === "busy" ? "Preparing…" : "Back up now"}
      </SoftButton>
      {state === "done" && <p className="text-sm font-bold text-pink">Backup saved.</p>}
      {state instanceof Error && <p className="text-sm font-bold text-red">Couldn&apos;t back up: {state.message}</p>}
    </>
  );
}

function RestoreButton() {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <>
      <button onClick={() => input.current?.click()} className="min-h-11 font-bold text-muted">
        Restore from a backup…
      </button>
      <input
        ref={input}
        type="file"
        accept=".zip,.db,application/zip"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          const backup = await readBackup(file);
          if (!backup) return setMessage("That file isn't a Smush Lifts backup.");
          const when = backup.exportedAt ? ` from ${day(Date.parse(backup.exportedAt))}` : "";
          if (!confirm(`Replace everything on this phone with the backup${when}? Workouts logged since then will be lost.`)) return;
          await restoreBackup(backup.bytes, backup.exportedAt);
          setMessage("Restored.");
        }}
      />
      {message && <p className="text-sm font-bold text-pink">{message}</p>}
    </>
  );
}

function PhotosButton() {
  const [progress, setProgress] = useState<{ saved: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(0);

  useEffect(() => {
    countSavedPhotos().then(setProgress, () => {});
  }, []);

  const complete = progress && progress.saved >= progress.total;
  return (
    <>
      <SoftButton
        disabled={busy || Boolean(complete)}
        onClick={async () => {
          setBusy(true);
          setFailed(0);
          try {
            setFailed(await saveAllPhotos((saved, total) => setProgress({ saved, total })));
          } finally {
            setBusy(false);
          }
        }}
      >
        {complete ? "All photos saved" : busy ? "Downloading…" : "Download all photos"}
      </SoftButton>
      {progress && !complete && (
        <p className="text-sm text-muted">
          {progress.saved} of {progress.total} saved
        </p>
      )}
      {failed > 0 && !busy && (
        <p className="text-sm text-muted">
          {failed} couldn’t download. Tap again on a better connection to get the rest.
        </p>
      )}
    </>
  );
}

function StepButton({ label, ...props }: { label: string } & React.ComponentProps<"button">) {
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
