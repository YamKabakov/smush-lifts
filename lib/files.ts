/**
 * Files on her phone: the database and her progress photos. They live in the
 * browser's IndexedDB, which a home-screen web app on iOS keeps in its own
 * container — separate from Safari's, and not swept after 7 idle days.
 * Removing the app from the home screen deletes it, which is what backups
 * are for.
 */
export async function readFile(path: string): Promise<Uint8Array | null> {
  const blob = await idb<Blob | undefined>("readonly", (store) => store.get(path));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

export async function writeFile(path: string, bytes: Uint8Array) {
  await idb("readwrite", (store) => store.put(new Blob([bytes as BlobPart]), path));
}

export async function deleteFile(path: string) {
  await idb("readwrite", (store) => store.delete(path));
}

/** Every stored path that starts with `prefix` ("photos/"). */
export async function listFiles(prefix: string): Promise<string[]> {
  const keys = await idb<IDBValidKey[]>("readonly", (store) => store.getAllKeys());
  return keys.map(String).filter((key) => key.startsWith(prefix));
}

/** A URL an <img> can show; revoke it when done. */
export async function fileUrl(path: string): Promise<string | null> {
  const blob = await idb<Blob | undefined>("readonly", (store) => store.get(path));
  return blob ? URL.createObjectURL(blob) : null;
}

/**
 * Asks the browser not to evict our storage under pressure. Installed iOS
 * web apps are granted it; plain Safari tabs usually aren't. Returns whether
 * the storage is persistent now.
 */
export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

let opening: Promise<IDBDatabase> | null = null;

function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("smush-lifts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening.then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const request = run(database.transaction("files", mode).objectStore("files"));
        request.onsuccess = () => resolve(request.result as T);
        request.onerror = () => reject(request.error);
      }),
  );
}
