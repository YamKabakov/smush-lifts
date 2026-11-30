import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bodyMetrics, progressPhotos } from "@/db/schema";
import { deleteFile, writeFile } from "./files";
import { saved } from "./store";

/** Bodyweight is lbs; every measurement is inches. */
export const MEASUREMENTS = [
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "glutes", label: "Glutes" },
  { key: "thighs", label: "Thighs" },
  { key: "arms", label: "Arms" },
  { key: "chest", label: "Chest" },
  { key: "calves", label: "Calves" },
] as const;

export type MetricKind = "weight" | (typeof MEASUREMENTS)[number]["key"];
export type MetricRow = typeof bodyMetrics.$inferSelect;

export function metricHistory(kind: MetricKind): MetricRow[] {
  return db.select().from(bodyMetrics).where(eq(bodyMetrics.kind, kind)).orderBy(asc(bodyMetrics.measuredAt)).all();
}

/** Latest value and the change since the first entry. */
export function metricSummary(kind: MetricKind) {
  const rows = metricHistory(kind);
  if (!rows.length) return null;
  const first = rows[0];
  const last = rows[rows.length - 1];
  return { latest: last.value, at: last.measuredAt, change: last.value - first.value, since: first.measuredAt, count: rows.length };
}

export async function logMetric(kind: MetricKind, value: number, at = Date.now()) {
  db.insert(bodyMetrics).values({ kind, value, measuredAt: at }).run();
  await saved();
}

export async function deleteMetric(id: number) {
  db.delete(bodyMetrics).where(eq(bodyMetrics.id, id)).run();
  await saved();
}

/* ------------------------------------------------------------------ photos */

export type Pose = "front" | "side" | "back";
export type PhotoRow = typeof progressPhotos.$inferSelect;

export function listPhotos(): PhotoRow[] {
  return db.select().from(progressPhotos).orderBy(desc(progressPhotos.takenAt), asc(progressPhotos.pose)).all();
}

/**
 * Saves photos she picked or took. Each is scaled to at most 1600px on its
 * long side as JPEG, so years of check-ins fit comfortably on the phone and
 * in a backup. Dated by when the photo was taken, if the file says so.
 */
export async function addPhotos(files: File[], pose: Pose) {
  for (const file of files) {
    const bytes = await shrink(file);
    const path = `photos/${crypto.randomUUID()}.jpg`;
    await writeFile(path, bytes);
    db.insert(progressPhotos)
      .values({ takenAt: file.lastModified || Date.now(), pose, file: path })
      .run();
  }
  await saved();
}

export async function deletePhoto(id: number) {
  const row = db.select().from(progressPhotos).where(eq(progressPhotos.id, id)).get();
  if (!row) return;
  db.delete(progressPhotos).where(eq(progressPhotos.id, id)).run();
  await deleteFile(row.file);
  await saved();
}

async function shrink(file: File): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that photo"))), "image/jpeg", 0.85),
  );
  return new Uint8Array(await blob.arrayBuffer());
}
