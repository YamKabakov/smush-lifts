import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import sleepy from "@/assets/mascot/sleepy.webp";
import { ChevronIcon } from "./icons";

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

/** A friendly blank screen for a feature that has nothing in it yet,
 *  with Duchess asleep on it. */
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Image src={sleepy} alt="" className="mb-2 h-auto w-44" />
      <p className="text-lg font-extrabold">{title}</p>
      <p className="max-w-xs text-muted">{children}</p>
    </div>
  );
}

/** "‹ Home" at the top of a pushed screen. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-ms-1 inline-flex min-h-11 items-center gap-1 font-bold text-pink">
      <ChevronIcon className="size-5 rotate-180" />
      {children}
    </Link>
  );
}

/** A full-width secondary action: white with a pink outline, so it reads as
 *  a button on white pages and on blush cards alike. */
export function SoftButton({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-pink-soft bg-ground px-5 font-extrabold text-pink active:bg-blush disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
