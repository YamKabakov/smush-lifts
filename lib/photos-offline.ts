import { allPhotoUrls } from "./exercises";

/**
 * Exercise photos are ~17 MB in all, too much to download at install. The
 * service worker saves each one the first time it's shown; this downloads
 * the rest on request, into the same cache (see scripts/build-sw.mjs).
 */
export const PHOTO_CACHE = "exercise-photos";

export async function countSavedPhotos(): Promise<{ saved: number; total: number }> {
  const total = allPhotoUrls().length;
  if (!("caches" in window)) return { saved: 0, total };
  const cache = await caches.open(PHOTO_CACHE);
  return { saved: (await cache.keys()).length, total };
}

/** Downloads every photo not saved yet, six at a time, reporting progress. */
export async function saveAllPhotos(onProgress: (saved: number, total: number) => void) {
  const cache = await caches.open(PHOTO_CACHE);
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  const urls = allPhotoUrls();
  const missing = urls.filter((url) => !have.has(url));
  let saved = urls.length - missing.length;
  onProgress(saved, urls.length);

  const queue = [...missing];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        const response = await fetch(url);
        if (response.ok) await cache.put(url, response);
      } catch {
        // Offline or flaky: whatever was saved stays saved; try again later.
      }
      onProgress(++saved, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}
