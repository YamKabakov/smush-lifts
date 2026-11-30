"use client";

import { useEffect } from "react";
import { withBase } from "@/lib/base-path";

/**
 * Registers out/sw.js (written by scripts/build-sw.mjs), which keeps the app
 * on her phone for offline use. When a new deploy's worker takes over, the
 * page reloads once to run the new code. Her data is in IndexedDB, outside
 * the worker's cache, so an update never touches it.
 *
 * Production only: in `next dev` a cache-first worker would serve stale code.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    const onChange = () => {
      // The first install also fires this; there is nothing old to replace.
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    navigator.serviceWorker.register(withBase("/sw.js"), { scope: withBase("/") }).catch(() => {});

    // Opening the app from the home screen resumes it rather than reloading
    // it, so look for a new version each time it comes back to the front.
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        navigator.serviceWorker.getRegistration().then((registration) => registration?.update());
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
