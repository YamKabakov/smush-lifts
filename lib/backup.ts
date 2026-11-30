import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { exportDatabase, isOurDatabase } from "@/db";
import { setSetting } from "./settings";
import { WASM_URL, replaceDatabase } from "./store";

/**
 * Her whole history is one SQLite file on one phone. A backup is that file
 * in a zip, handed to the iOS share sheet so it can go to iCloud Drive,
 * Files, or a WhatsApp chat with herself. Restoring reads it back.
 */
const DB_NAME = "smush-lifts.db";

export function backupFile(now = new Date()): File {
  const stamp = now.toISOString().slice(0, 10);
  const zip = zipSync({
    [DB_NAME]: exportDatabase(),
    "backup.json": strToU8(JSON.stringify({ app: "smush-lifts", exportedAt: now.toISOString() })),
  });
  return new File([zip as BlobPart], `smush-lifts-backup-${stamp}.zip`, { type: "application/zip" });
}

/** Opens the share sheet (or downloads, where sharing files isn't offered).
 *  Returns false if she closed the sheet without saving it anywhere. */
export async function shareBackup(): Promise<boolean> {
  const file = backupFile();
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
export async function readBackup(file: File): Promise<{ bytes: Uint8Array; exportedAt: string | null } | null> {
  const raw = new Uint8Array(await file.arrayBuffer());
  let bytes = raw;
  let exportedAt: string | null = null;
  try {
    const entries = unzipSync(raw);
    const name = Object.keys(entries).find((n) => n.endsWith(".db"));
    if (!name) return null;
    bytes = entries[name];
    if (entries["backup.json"]) exportedAt = JSON.parse(strFromU8(entries["backup.json"])).exportedAt ?? null;
  } catch {
    // Not a zip — maybe the .db file itself.
  }
  return (await isOurDatabase(bytes, { wasmUrl: WASM_URL })) ? { bytes, exportedAt } : null;
}

/** Her data becomes the backup's. The backup was taken before its own date
 *  was recorded, so the date is set here. */
export async function restoreBackup(bytes: Uint8Array, exportedAt: string | null) {
  await replaceDatabase(bytes);
  const when = exportedAt ? Date.parse(exportedAt) : NaN;
  if (Number.isFinite(when)) await setSetting("lastBackupAt", when);
}
