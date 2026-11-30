"use client";

import { useDialogs } from "./dialogs";
import { PencilIcon } from "./icons";

/** A title she can rename: the pencil says so, and tapping the title or the
 *  pencil opens a rename sheet. */
export function EditableTitle({
  value,
  onSave,
  small = false,
  what = "name",
}: {
  value: string;
  onSave: (value: string) => unknown;
  small?: boolean;
  /** For the sheet's title: "Rename workout". */
  what?: string;
}) {
  const { prompt } = useDialogs();
  const rename = async () => {
    const next = await prompt({ title: `Rename ${what}`, initial: value });
    if (next && next !== value) await onSave(next);
  };

  return (
    <button onClick={rename} className="group flex max-w-full min-w-0 items-center gap-2 text-start" aria-label={`${value}. Rename ${what}`}>
      <span
        className={`min-w-0 truncate font-black tracking-tight ${small ? "text-xl" : "text-[1.75rem] leading-tight"}`}
      >
        {value}
      </span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blush text-pink group-active:bg-pink-soft">
        <PencilIcon className="size-4" />
      </span>
    </button>
  );
}
