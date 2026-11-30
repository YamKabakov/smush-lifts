"use client";

import { useEffect, useState, useSyncExternalStore, type DependencyList } from "react";
import { exportDatabase, openDatabase } from "@/db";
import { withBase } from "./base-path";
import { readFile, requestPersistence, writeFile } from "./files";

/**
 * Her copy of the database, and the one rule around it: every change is
 * written to storage before the action that made it returns. Actions call
 * `saved()` after writing; it stores the file and tells every screen on show
 * to read again.
 */
const DB_FILE = "smush-lifts.db";
export const WASM_URL = withBase("/sql-wasm.wasm");

let opened: Promise<void> | null = null;

export function startDatabase() {
  opened ??= (async () => {
    await openDatabase(await readFile(DB_FILE), { wasmUrl: WASM_URL });
    // A first launch, or a migration that just ran, is written out at once.
    await persist();
    // Best effort: a refusal changes nothing today, it only means the browser
    // may clear storage under pressure, so it is not awaited by the screens.
    void requestPersistence();
  })();
  return opened;
}

/** One IndexedDB put is atomic, so the stored file is always a whole database.
 *  Saves queue behind each other in the order they were made. */
let writing: Promise<void> = Promise.resolve();

function persist() {
  const bytes = exportDatabase();
  writing = writing.catch(() => {}).then(() => writeFile(DB_FILE, bytes));
  return writing;
}

/* ------------------------------------------------------- reading on screen */

let version = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function saved() {
  await persist();
  version += 1;
  for (const listener of listeners) listener();
}

/** A restore: her database becomes these bytes. */
export async function replaceDatabase(bytes: Uint8Array) {
  await openDatabase(bytes, { wasmUrl: WASM_URL });
  await saved();
}

/**
 * Data for a screen, read again after every save. `undefined` until the
 * first read finishes — a few milliseconds, since everything is in memory —
 * and again when `deps` change. A save keeps the old value until the new one
 * is in, so the screen does not blink.
 */
export function useQuery<T>(load: () => Promise<T> | T, deps: DependencyList): T | undefined {
  const current = useSyncExternalStore(subscribe, () => version, () => 0);
  const [state, setState] = useState<{ deps: DependencyList; value: T }>();

  useEffect(() => {
    let live = true;
    Promise.resolve(load()).then((value) => {
      if (live) setState({ deps, value });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `deps` is the caller's list
  }, [current, ...deps]);

  const same = state && state.deps.length === deps.length && state.deps.every((d, i) => Object.is(d, deps[i]));
  return same ? state.value : undefined;
}
