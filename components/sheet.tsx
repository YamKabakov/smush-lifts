"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A panel that slides up from the bottom, iOS-style, over a dimmed page.
 * Built on <dialog> so focus, Escape and the backdrop behave natively.
 * `tall` makes it nearly full-height, for pickers with long lists.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  tall = false,
  action,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  tall?: boolean;
  /** A button at the right of the title bar, e.g. "Add (3)". */
  action?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-3xl bg-ground p-0 text-ink shadow-2xl backdrop:bg-ink/40 open:animate-[sheet-up_200ms_ease-out] ${
        tall ? "h-[92dvh] max-h-[92dvh]" : "max-h-[85dvh]"
      }`}
    >
      <div className="flex h-full max-h-[inherit] flex-col">
        <header className="flex items-center gap-2 border-b border-rule px-4 py-3">
          <button onClick={onClose} className="min-h-11 min-w-11 -ms-1 text-start font-bold text-muted">
            Close
          </button>
          <h2 className="flex-1 truncate text-center font-extrabold">{title}</h2>
          <div className="flex min-w-11 justify-end">{action}</div>
        </header>
        <div className="pb-safe flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </dialog>
  );
}

/** A full-width row in a sheet's menu. */
export function SheetButton({
  children,
  danger = false,
  ...props
}: { danger?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      className={`flex min-h-13 w-full items-center gap-3 border-b border-rule px-5 text-start font-bold active:bg-blush disabled:opacity-40 ${
        danger ? "text-red" : "text-ink"
      }`}
      {...props}
    >
      {children}
    </button>
  );
}
