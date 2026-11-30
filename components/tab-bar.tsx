"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BodyIcon, DumbbellIcon, GearIcon, HistoryIcon, HomeIcon } from "./icons";

const tabs: { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/history/", label: "History", Icon: HistoryIcon },
  { href: "/exercises/", label: "Exercises", Icon: DumbbellIcon },
  { href: "/body/", label: "Body", Icon: BodyIcon },
  { href: "/settings/", label: "Settings", Icon: GearIcon },
];

/** The five places she goes, always in reach. Hidden during a workout,
 *  which is full screen. Sits over the home indicator on Face ID phones. */
export function TabBar() {
  const pathname = usePathname();
  // The workout screen is full screen.
  if (pathname.startsWith("/workout")) return null;
  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href);

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-ground/95 backdrop-blur">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map(({ href, label, Icon }) => {
          const on = active(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  on ? "text-pink" : "text-muted"
                }`}
              >
                <Icon className="size-6" strokeWidth={on ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
