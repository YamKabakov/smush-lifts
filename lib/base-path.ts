/**
 * Where the app lives on its host. GitHub Pages serves this repo at
 * yamkabakov.github.io/smush-lifts/, so production builds set
 * BASE_PATH=/smush-lifts (see .github/workflows/deploy.yml); dev runs at /.
 *
 * Anything that builds a URL by hand — the wasm file, the service worker,
 * the manifest's icons — goes through `withBase`. next/link and next/image
 * add it themselves.
 */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? process.env.BASE_PATH ?? "";

export const withBase = (path: string) => `${basePath}${path}`;
