"use client";

import { useSyncExternalStore } from "react";
import { ShareIcon } from "./icons";

/** True when opened from the home-screen icon rather than a Safari tab. */
function isInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const noop = () => () => {};

/**
 * The first time she opens the link it is a Safari tab. This tells her how
 * to put it on her home screen, which is what makes it an app: full screen,
 * its own icon, offline, and storage Safari won't clean up.
 */
export function InstallHint() {
  // Server render and first paint say "installed" so nothing flashes on the
  // installed app; the browser's real answer replaces it right after.
  const installed = useSyncExternalStore(noop, isInstalled, () => true);
  if (installed) return null;

  return (
    <aside className="mb-5 rounded-card border-2 border-dashed border-pink-bright bg-ground p-4">
      <p className="font-extrabold">Add Smush Lifts to your home screen</p>
      <ol className="mt-2 flex flex-col gap-1 text-muted">
        <li>
          1. Tap <ShareIcon className="inline size-5 align-text-bottom text-pink" /> <b className="text-ink">Share</b> in
          Safari
        </li>
        <li>
          2. Choose <b className="text-ink">Add to Home Screen</b>
        </li>
        <li>3. Open it from the new icon</li>
      </ol>
    </aside>
  );
}
