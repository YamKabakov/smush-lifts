"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Sheet } from "./sheet";
import { PrimaryButton } from "./ui";

/**
 * In-app replacements for confirm() and prompt(): the same bottom sheet as
 * the rest of the app, with buttons that say what they do ("Delete
 * workout", not "OK").
 *
 *   const { confirm, prompt } = useDialogs();
 *   if (await confirm({ title: "Delete workout?", action: "Delete", danger: true })) …
 *   const name = await prompt({ title: "Rename", initial: workout.name });
 */
type ConfirmOptions = { title: string; message?: string; action: string; danger?: boolean; cancel?: string };
type PromptOptions = { title: string; initial?: string; placeholder?: string; action?: string };

type Open =
  | ({ kind: "confirm"; resolve: (ok: boolean) => void } & ConfirmOptions)
  | ({ kind: "prompt"; resolve: (value: string | null) => void } & PromptOptions);

const Dialogs = createContext<{
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
} | null>(null);

export function useDialogs() {
  const value = useContext(Dialogs);
  if (!value) throw new Error("useDialogs needs <DialogsProvider>");
  return value;
}

export function DialogsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setOpen({ kind: "confirm", resolve, ...options })),
    [],
  );
  const prompt = useCallback(
    (options: PromptOptions) => new Promise<string | null>((resolve) => setOpen({ kind: "prompt", resolve, ...options })),
    [],
  );

  const close = (result: boolean | string | null) => {
    if (!open) return;
    if (open.kind === "confirm") open.resolve(result === true);
    else open.resolve(typeof result === "string" ? result : null);
    setOpen(null);
  };

  return (
    <Dialogs.Provider value={{ confirm, prompt }}>
      {children}
      <Sheet open={open !== null} onClose={() => close(null)} title={open?.title ?? ""}>
        {open?.kind === "confirm" && (
          <div className="flex flex-col gap-3 p-5">
            {open.message && <p className="pb-2 text-muted">{open.message}</p>}
            <PrimaryButton onClick={() => close(true)} className={open.danger ? "bg-red active:bg-red" : ""}>
              {open.action}
            </PrimaryButton>
            <button onClick={() => close(false)} className="min-h-12 font-bold text-muted">
              {open.cancel ?? "Cancel"}
            </button>
          </div>
        )}
        {open?.kind === "prompt" && (
          <form
            className="flex flex-col gap-4 p-5"
            onSubmit={(event) => {
              event.preventDefault();
              const value = input.current?.value.trim() ?? "";
              if (value) close(value);
            }}
          >
            <input
              ref={input}
              autoFocus
              defaultValue={open.initial}
              placeholder={open.placeholder}
              enterKeyHint="done"
              className="min-h-13 rounded-2xl bg-blush px-4 text-lg font-bold outline-none focus:ring-2 focus:ring-pink"
            />
            <PrimaryButton type="submit">{open.action ?? "Save"}</PrimaryButton>
          </form>
        )}
      </Sheet>
    </Dialogs.Provider>
  );
}
