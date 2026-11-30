import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { exportDatabase, isOurDatabase } from "@/db";
import { deleteFile, listFiles, readFile, writeFile } from "./files";
import { setSetting } from "./settings";
import { WASM_URL, replaceDatabase } from "./store";

/**
 * Her whole history is one SQLite file on one phone, plus her progress
 * photos (lib/body.ts). A backup is all of them in a zip, handed to the iOS share sheet so it can go to iCloud Drive,
 * Files, or a WhatsApp chat with herself. Restoring reads it back.
 */
const DB_NAME = "smush-lifts.db";

export async function backupFile(now = new Date()): Promise<File> {
  const stamp = now.toISOString().slice(0, 10);
  const entries: Record<string, Uint8Array> = {
    [DB_NAME]: exportDatabase(),
    "backup.json": strToU8(JSON.stringify({ app: "smush-lifts", exportedAt: now.toISOString() })),
  };
  for (const path of await listFiles("photos/")) {
    const bytes = await readFile(path);
    if (bytes) entries[path] = bytes;
  }
  // Photos are already JPEG; squeezing them again only costs time.
  const zip = zipSync(entries, { level: 0 });
  return new File([zip as BlobPart], `smush-lifts-backup-${stamp}.zip`, { type: "application/zip" });
}

/** Opens the share sheet (or downloads, where sharing files isn't offered).
 *  Returns false if she closed the sheet without saving it anywhere. */
export async function shareBackup(): Promise<boolean> {
  const file = await backupFile();
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Smush Lifts backup" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      throw error;
    }
  } else {
    const url = URL.createObjectURL(file);
    const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  await setSetting("lastBackupAt", Date.now());
  return true;
}

/** The database inside a backup zip (or a bare .db file), if it is one of ours. */
export type Backup = { bytes: Uint8Array; photos: Record<string, Uint8Array>; exportedAt: string | null };

export async function readBackup(file: File): Promise<Backup | null> {
  const raw = new Uint8Array(await file.arrayBuffer());
  let bytes = raw;
  let exportedAt: string | null = null;
  const photos: Record<string, Uint8Array> = {};
  try {
    const entries = unzipSync(raw);
    const name = Object.keys(entries).find((n) => n.endsWith(".db"));
    if (!name) return null;
    bytes = entries[name];
    if (entries["backup.json"]) exportedAt = JSON.parse(strFromU8(entries["backup.json"])).exportedAt ?? null;
    for (const [path, data] of Object.entries(entries)) if (path.startsWith("photos/")) photos[path] = data;
  } catch {
    // Not a zip — maybe the .db file itself.
  }
  return (await isOurDatabase(bytes, { wasmUrl: WASM_URL })) ? { bytes, photos, exportedAt } : null;
}

/** Her data becomes the backup's. The backup was taken before its own date
 *  was recorded, so the date is set here. */
export async function restoreBackup({ bytes, photos, exportedAt }: Backup) {
  for (const path of await listFiles("photos/")) await deleteFile(path);
  for (const [path, data] of Object.entries(photos)) await writeFile(path, data);
  await replaceDatabase(bytes);
  const when = exportedAt ? Date.parse(exportedAt) : NaN;
  if (Number.isFinite(when)) await setSetting("lastBackupAt", when);
}
