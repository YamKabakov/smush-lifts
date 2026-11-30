"use client";

import { useRef, useState } from "react";
import { useDialogs } from "@/components/dialogs";
import { ChevronIcon, PlusIcon } from "@/components/icons";
import { LineChart } from "@/components/line-chart";
import { Sheet, SheetButton } from "@/components/sheet";
import { StoredImage } from "@/components/stored-image";
import { Card, EmptyState, PageTitle, PrimaryButton, SectionTitle, SoftButton } from "@/components/ui";
import {
  MEASUREMENTS,
  addPhotos,
  deleteMetric,
  deletePhoto,
  listPhotos,
  logMetric,
  metricHistory,
  metricSummary,
  type MetricKind,
  type PhotoRow,
  type Pose,
} from "@/lib/body";
import { day, num } from "@/lib/format";
import { useQuery } from "@/lib/store";

const UNIT: Record<string, string> = { weight: "lbs" };
const unit = (kind: MetricKind) => UNIT[kind] ?? "in";
const labelOf = (kind: MetricKind) => (kind === "weight" ? "Weight" : MEASUREMENTS.find((m) => m.key === kind)!.label);

export default function Body() {
  const [open, setOpen] = useState<MetricKind | null>(null);

  return (
    <>
      <PageTitle>Body</PageTitle>
      <WeightCard onOpen={() => setOpen("weight")} />

      <SectionTitle>Measurements</SectionTitle>
      <MeasurementList onOpen={setOpen} />

      <SectionTitle>Progress photos</SectionTitle>
      <Photos />

      <MetricSheet kind={open} onClose={() => setOpen(null)} />
    </>
  );
}

/* ------------------------------------------------------------------ weight */

function useLog() {
  const { prompt } = useDialogs();
  return async (kind: MetricKind) => {
    const value = await prompt({
      title: kind === "weight" ? "Log weight" : `Log ${labelOf(kind).toLowerCase()}`,
      numeric: true,
      unit: unit(kind),
      placeholder: kind === "weight" ? "e.g. 135.4" : "e.g. 27.5",
      action: "Save",
    });
    if (value) await logMetric(kind, Number.parseFloat(value));
  };
}

function Change({ value, kind }: { value: number; kind: MetricKind }) {
  if (Math.abs(value) < 0.05) return <span className="text-muted">no change</span>;
  return (
    <span className="font-bold text-ink">
      {value > 0 ? "+" : "−"}
      {num(Math.abs(Math.round(value * 10) / 10))} {unit(kind)}
    </span>
  );
}

function WeightCard({ onOpen }: { onOpen: () => void }) {
  const data = useQuery(() => ({ summary: metricSummary("weight"), history: metricHistory("weight") }), []);
  const log = useLog();
  if (!data) return null;
  const { summary, history } = data;

  return (
    <Card className="flex flex-col gap-3">
      <button onClick={onOpen} disabled={!summary} className="flex items-end justify-between gap-3 text-start">
        <span>
          <span className="block text-sm font-extrabold tracking-wide text-muted uppercase">Bodyweight</span>
          <span className="block text-3xl font-black">{summary ? `${num(summary.latest)} lbs` : "—"}</span>
          {summary && summary.count > 1 && (
            <span className="block text-sm text-muted">
              <Change value={summary.change} kind="weight" /> since {day(summary.since)}
            </span>
          )}
        </span>
        {summary && <ChevronIcon className="mb-1 size-5 text-muted" />}
      </button>
      {history.length >= 2 && (
        <LineChart points={history.map((r) => ({ at: r.measuredAt, value: r.value }))} format={(v) => `${num(v)} lbs`} label="Bodyweight" />
      )}
      <SoftButton onClick={() => log("weight")}>
        <PlusIcon className="size-5" />
        Log weight
      </SoftButton>
    </Card>
  );
}

/* ------------------------------------------------------------ measurements */

function MeasurementList({ onOpen }: { onOpen: (kind: MetricKind) => void }) {
  const summaries = useQuery(() => MEASUREMENTS.map((m) => ({ ...m, summary: metricSummary(m.key) })), []);
  const log = useLog();

  return (
    <ul className="overflow-hidden rounded-card bg-blush">
      {summaries?.map((m) => (
        <li key={m.key} className="flex items-center border-b border-rule last:border-b-0">
          <button onClick={() => (m.summary ? onOpen(m.key) : log(m.key))} className="flex min-h-14 flex-1 items-center gap-3 px-4 text-start">
            <span className="flex-1 font-extrabold">{m.label}</span>
            {m.summary ? (
              <span className="text-end">
                <span className="block font-black">{num(m.summary.latest)} in</span>
                {m.summary.count > 1 && (
                  <span className="block text-xs text-muted">
                    <Change value={m.summary.change} kind={m.key} />
                  </span>
                )}
              </span>
            ) : (
              <span className="text-sm font-bold text-pink">Add</span>
            )}
          </button>
          {m.summary && (
            <button onClick={() => log(m.key)} aria-label={`Log ${m.label.toLowerCase()}`} className="me-2 grid size-10 place-items-center rounded-full bg-ground text-pink">
              <PlusIcon className="size-5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** One measure's chart and every entry, with delete. */
function MetricSheet({ kind, onClose }: { kind: MetricKind | null; onClose: () => void }) {
  const history = useQuery(() => (kind ? metricHistory(kind) : []), [kind]);
  const log = useLog();
  const { confirm } = useDialogs();

  return (
    <Sheet open={kind !== null} onClose={onClose} title={kind ? labelOf(kind) : ""} tall>
      {kind && history && (
        <div className="flex flex-col gap-4 p-5">
          {history.length >= 2 && (
            <LineChart points={history.map((r) => ({ at: r.measuredAt, value: r.value }))} format={(v) => `${num(v)} ${unit(kind)}`} label={labelOf(kind)} />
          )}
          <PrimaryButton onClick={() => log(kind)}>Log {labelOf(kind).toLowerCase()}</PrimaryButton>
          <ul>
            {[...history].reverse().map((r) => (
              <li key={r.id} className="flex min-h-12 items-center justify-between border-b border-rule">
                <span className="text-muted">{day(r.measuredAt)}</span>
                <span className="flex items-center gap-3">
                  <b>
                    {num(r.value)} {unit(kind)}
                  </b>
                  <button
                    onClick={async () => {
                      const ok = await confirm({ title: "Delete this entry?", action: "Delete entry", danger: true });
                      if (ok) await deleteMetric(r.id);
                    }}
                    className="min-h-10 px-2 text-sm font-bold text-red"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ photos */

function Photos() {
  const photos = useQuery(() => listPhotos(), []);
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File[] | null>(null);
  const [viewing, setViewing] = useState<PhotoRow | null>(null);
  const [comparing, setComparing] = useState<PhotoRow[] | null>(null);
  const [compare, setCompare] = useState<PhotoRow[] | null>(null);
  const { confirm } = useDialogs();

  const tap = (photo: PhotoRow) => {
    if (!comparing) return setViewing(photo);
    const next = comparing.some((p) => p.id === photo.id) ? comparing.filter((p) => p.id !== photo.id) : [...comparing, photo];
    if (next.length === 2) {
      setCompare([...next].sort((a, b) => a.takenAt - b.takenAt));
      setComparing(null);
    } else setComparing(next);
  };

  return (
    <>
      <div className="flex gap-3 pb-3">
        <SoftButton onClick={() => input.current?.click()}>
          <PlusIcon className="size-5" />
          Add photos
        </SoftButton>
        {photos && photos.length >= 2 && (
          <SoftButton onClick={() => setComparing(comparing ? null : [])} className={comparing ? "border-pink" : ""}>
            {comparing ? "Cancel" : "Compare"}
          </SoftButton>
        )}
      </div>
      {comparing && <p className="pb-3 text-sm font-bold text-pink">Tap two photos to see them side by side.</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) setPicked(files);
        }}
      />

      {photos && photos.length === 0 && (
        <EmptyState title="No photos yet">They stay on this phone only. Same spot, same light every few weeks makes the best comparison.</EmptyState>
      )}

      <ul className="grid grid-cols-3 gap-2">
        {photos?.map((photo) => {
          const selected = comparing?.some((p) => p.id === photo.id);
          return (
            <li key={photo.id}>
              <button onClick={() => tap(photo)} className={`relative block w-full overflow-hidden rounded-xl ${selected ? "ring-4 ring-pink" : ""}`}>
                <StoredImage path={photo.file} alt={`${photo.pose} photo, ${day(photo.takenAt)}`} className="aspect-[3/4] w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 px-1.5 pt-4 pb-1 text-start text-[11px] font-bold text-white">
                  {day(photo.takenAt)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Sheet open={picked !== null} onClose={() => setPicked(null)} title="Which pose?">
        {(["front", "side", "back"] as Pose[]).map((pose) => (
          <SheetButton
            key={pose}
            onClick={async () => {
              const files = picked ?? [];
              setPicked(null);
              await addPhotos(files, pose);
            }}
          >
            {pose[0].toUpperCase() + pose.slice(1)}
          </SheetButton>
        ))}
      </Sheet>

      <Sheet open={viewing !== null} onClose={() => setViewing(null)} title={viewing ? `${day(viewing.takenAt)} · ${viewing.pose}` : ""} tall>
        {viewing && (
          <div className="flex flex-col gap-4 p-5">
            <StoredImage path={viewing.file} alt="" className="w-full rounded-card" />
            <button
              onClick={async () => {
                const ok = await confirm({ title: "Delete this photo?", message: "It's removed from this phone.", action: "Delete photo", danger: true });
                if (!ok) return;
                await deletePhoto(viewing.id);
                setViewing(null);
              }}
              className="min-h-12 font-bold text-red"
            >
              Delete photo
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={compare !== null} onClose={() => setCompare(null)} title="Compare" tall>
        {compare && (
          <div className="grid grid-cols-2 gap-2 p-3">
            {compare.map((p) => (
              <figure key={p.id}>
                <StoredImage path={p.file} alt={`${p.pose}, ${day(p.takenAt)}`} className="aspect-[3/4] w-full rounded-xl object-cover" />
                <figcaption className="pt-1 text-center text-sm font-bold">{day(p.takenAt)}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </Sheet>
    </>
  );
}
