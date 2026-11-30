import { allDrawingUrls } from "./exercises";

/**
 * The full exercise drawings are ~11 MB in all, more than is worth
 * downloading at install (the small list pictures are). The service worker
 * saves each drawing the first time it's shown; this downloads the rest on
 * request, into the same cache (see scripts/build-sw.mjs).
 */
export const PHOTO_CACHE = "exercise-photos";

export async function countSavedPhotos(): Promise<{ saved: number; total: number }> {
  const total = allDrawingUrls().length;
  if (!("caches" in window)) return { saved: 0, total };
  const cache = await caches.open(PHOTO_CACHE);
  return { saved: (await cache.keys()).length, total };
}

/** Downloads every drawing not saved yet, six at a time, reporting progress.
 *  Returns how many couldn't be downloaded. */
export async function saveAllPhotos(onProgress: (saved: number, total: number) => void): Promise<number> {
  const cache = await caches.open(PHOTO_CACHE);
  const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  const urls = allDrawingUrls();
  const missing = urls.filter((url) => !have.has(url));
  let saved = urls.length - missing.length;
  onProgress(saved, urls.length);

  let failed = 0;
  const queue = [...missing];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        await cache.put(url, response);
        onProgress(++saved, urls.length);
      } catch {
        // Offline or flaky: whatever was saved stays saved; try again later.
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return failed;
}
