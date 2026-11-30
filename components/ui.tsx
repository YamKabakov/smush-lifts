import type { ComponentProps, ReactNode } from "react";

/** The big iOS-style title at the top of each tab, with room for one action. */
export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 pb-4">
      <h1 className="text-[2rem] leading-tight font-black tracking-tight">{children}</h1>
      {action}
    </div>
  );
}

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`rounded-card bg-blush p-4 ${className}`} {...props} />;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="px-1 pb-2 pt-6 text-sm font-extrabold tracking-wide text-muted uppercase">{children}</h2>;
}

/** The one thing to tap on a screen. Pink with white text (4.76:1). */
export function PrimaryButton({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-pink px-5 text-lg font-extrabold text-white shadow-card transition active:scale-[0.98] active:bg-pink-deep disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

/** A friendly blank screen for a feature that has nothing in it yet. */
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <div aria-hidden className="mb-2 grid size-20 place-items-center rounded-full bg-pink-soft text-4xl">
        <svg viewBox="0 0 24 24" className="size-10 text-pink-bright" fill="currentColor">
          <path d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z" />
        </svg>
      </div>
      <p className="text-lg font-extrabold">{title}</p>
      <p className="max-w-xs text-muted">{children}</p>
    </div>
  );
}
