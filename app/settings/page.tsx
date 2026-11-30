"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useDialogs } from "@/components/dialogs";
import { ChevronIcon, MinusIcon, PlusIcon } from "@/components/icons";
import { Card, PageTitle, SectionTitle, SoftButton } from "@/components/ui";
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

      <SectionTitle>Import</SectionTitle>
      <Link href="/import/" className="flex items-center gap-3 rounded-card bg-blush p-4">
        <span className="flex-1">
          <b className="block font-extrabold">Import from Hevy</b>
          <span className="text-sm text-muted">Bring your workout history over from the Hevy app.</span>
        </span>
        <ChevronIcon className="size-5 text-pink" />
      </Link>

      <SectionTitle>Offline</SectionTitle>
      <Card className="flex flex-col gap-3">
        <div>
          <p className="font-extrabold">Exercise drawings</p>
          <p className="text-sm text-muted">
            Each drawing is saved the first time you open it. Download them all (about 11 MB, best on Wi-Fi) to see
            every exercise with no signal.
          </p>
        </div>
        <DrawingsButton />
        <p className="text-sm text-muted">
          {persisted === undefined
            ? "Checking storage…"
            : persisted
              ? "Protected storage is on: iOS won't clear your data to free space."
              : "Open the app from your home screen to protect your storage."}
        </p>
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card className="flex flex-col gap-1 text-sm text-muted">
        <p>
          <b className="text-ink">Smush Lifts</b>, made with love by Yam.
        </p>
        <p>
          Exercise data by{" "}
          <a href="https://repdb.co" target="_blank" rel="noopener" className="font-bold text-pink underline">
            RepDB (repdb.co)
          </a>
          .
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
  const { confirm } = useDialogs();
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
          const ok = await confirm({
            title: `Restore the backup${when}?`,
            message: "Everything on this phone is replaced by the backup. Workouts logged since then will be lost.",
            action: "Restore backup",
            danger: true,
          });
          if (!ok) return;
          await restoreBackup(backup);
          setMessage("Restored.");
        }}
      />
      {message && <p className="text-sm font-bold text-pink">{message}</p>}
    </>
  );
}

function DrawingsButton() {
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
        {complete ? "All drawings saved" : busy ? "Downloading…" : "Download all drawings"}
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
