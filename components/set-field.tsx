"use client";

import { useEffect, useRef } from "react";
import { clock, digitsToSeconds, num } from "@/lib/format";

/**
 * A number cell in a set row. Uncontrolled, so the keyboard and caret stay
 * put while she types; each change is saved shortly after she stops
 * typing, and at once when she leaves the field. A value changed from
 * elsewhere (ticking the set fills it in) is written into the field when
 * she isn't typing in it.
 *
 * `time` fields read digits like a timer: typing 1-3-0 shows 1:30.
 */
export function SetField({
  value,
  placeholder,
  onCommit,
  time = false,
  decimal = false,
  label,
  done,
}: {
  value: number | null;
  placeholder: number | null;
  onCommit: (value: number | null) => void;
  time?: boolean;
  decimal?: boolean;
  label: string;
  done: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (v: number | null) => (time ? clock(v) : num(v));

  useEffect(() => {
    const input = ref.current;
    if (input && document.activeElement !== input) input.value = show(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `show` only depends on `time`
  }, [value, time]);

  const commit = () => {
    clearTimeout(timer.current);
    const next = parseField(ref.current?.value ?? "", time);
    if (next !== value) onCommit(next);
  };

  return (
    <input
      ref={ref}
      data-field={label}
      defaultValue={show(value)}
      aria-label={label}
      placeholder={show(placeholder ?? 0)}
      inputMode={time ? "numeric" : decimal ? "decimal" : "numeric"}
      enterKeyHint="done"
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        if (time) {
          const seconds = digitsToSeconds(event.target.value);
          event.target.value = seconds === null ? "" : clock(seconds);
        }
        clearTimeout(timer.current);
        timer.current = setTimeout(commit, 500);
      }}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      className={`h-10 w-full min-w-0 rounded-xl text-center text-lg font-extrabold outline-none placeholder:font-bold placeholder:text-muted/60 focus:ring-2 focus:ring-pink ${
        done ? "bg-transparent" : "bg-blush"
      }`}
    />
  );
}

/** What a field's text means: seconds for a time field, else a number. */
export function parseField(text: string, time = false): number | null {
  if (time) return digitsToSeconds(text);
  const n = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
