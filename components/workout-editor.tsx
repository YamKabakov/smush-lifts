"use client";

import { useRef, useState } from "react";
import type { Kind } from "@/lib/exercises";
import { describeSet } from "@/lib/format";
import {
  addExercises,
  addSet,
  deleteSet,
  moveWorkoutExercise,
  removeWorkoutExercise,
  setExerciseNotes,
  toggleSupersetWithNext,
  updateSet,
  updateWorkout,
  previousFor,
  type SetRow,
  type SetType,
  type SetValues,
  type WorkoutExerciseView,
  type WorkoutView,
} from "@/lib/workouts";
import { recordsForSet } from "@/lib/progress";
import { useDialogs } from "./dialogs";
import { ExerciseInfo } from "./exercise-info";
import { ExercisePicker } from "./exercise-picker";
import { ExerciseThumb } from "./exercise-thumb";
import { CheckIcon, DotsIcon, InfoIcon, PlusIcon } from "./icons";
import { useCelebrateRecord } from "./record-toast";
import { SetField, parseField } from "./set-field";
import { Sheet, SheetButton } from "./sheet";
import { SoftButton } from "./ui";

/**
 * The exercises and sets of one workout, editable in place. Used for the
 * workout in progress and for fixing a past one; every change is saved as
 * it happens.
 */
export function WorkoutEditor({ workout, tips = false }: { workout: WorkoutView; tips?: boolean }) {
  const [picking, setPicking] = useState(false);

  return (
    <>
      {tips && workout.exercises.length > 0 && (
        <p className="mb-3 flex gap-2 rounded-2xl bg-blush px-4 py-3 text-sm text-muted">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-pink" />
          <span>
            Tap an <b className="text-ink">exercise name</b> for how to do it. Tap a <b className="text-ink">set number</b> to
            mark a warm-up, drop set or effort.
          </span>
        </p>
      )}
      <WorkoutNote workout={workout} />
      <div className="flex flex-col gap-4">
        {workout.exercises.map((item, index) => (
          <ExerciseCard
            key={item.id}
            item={item}
            first={index === 0}
            last={index === workout.exercises.length - 1}
          />
        ))}
      </div>

      <SoftButton className="mt-5" onClick={() => setPicking(true)}>
        <PlusIcon className="size-5" />
        Add exercises
      </SoftButton>

      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(ids) => addExercises(workout.id, ids)} />
    </>
  );
}

/** A note for the whole session ("felt tired", "new gym"), tucked behind a
 *  button until she wants one. */
function WorkoutNote({ workout }: { workout: WorkoutView }) {
  const [open, setOpen] = useState(Boolean(workout.notes));
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mb-3 flex min-h-10 items-center gap-1.5 text-sm font-bold text-pink">
        <PlusIcon className="size-4" />
        Note for this workout
      </button>
    );
  }
  return (
    <textarea
      autoFocus={!workout.notes}
      defaultValue={workout.notes ?? ""}
      onBlur={(event) => updateWorkout(workout.id, { notes: event.target.value.trim() || null })}
      placeholder="How did it feel? Anything to remember next time?"
      rows={2}
      className="mb-3 w-full resize-none rounded-2xl bg-blush px-4 py-3 outline-none focus:ring-2 focus:ring-pink"
    />
  );
}

/* ------------------------------------------------------------ one exercise */

const COLUMNS: Record<Kind, { key: keyof SetValues; label: string; time?: boolean; decimal?: boolean }[]> = {
  weight: [
    { key: "weight", label: "lbs", decimal: true },
    { key: "reps", label: "reps" },
  ],
  bodyweight: [
    { key: "weight", label: "+lbs", decimal: true },
    { key: "reps", label: "reps" },
  ],
  assisted: [
    { key: "weight", label: "−lbs", decimal: true },
    { key: "reps", label: "reps" },
  ],
  duration: [{ key: "seconds", label: "time", time: true }],
  cardio: [
    { key: "distance", label: "mi", decimal: true },
    { key: "seconds", label: "time", time: true },
  ],
};

/** What must be filled in before a set can be ticked. */
const REQUIRED: Record<Kind, (keyof SetValues)[]> = {
  weight: ["reps"],
  bodyweight: ["reps"],
  assisted: ["reps"],
  duration: ["seconds"],
  cardio: ["seconds"],
};

function ExerciseCard({
  item,
  first,
  last,
}: {
  item: WorkoutExerciseView;
  first: boolean;
  last: boolean;
}) {
  const [menu, setMenu] = useState(false);
  const [info, setInfo] = useState(false);
  const [notesOpen, setNotesOpen] = useState(Boolean(item.notes));
  const { confirm } = useDialogs();
  const { exercise } = item;
  const columns = COLUMNS[exercise.kind];
  const grid = columns.length === 2 ? "grid-cols-[2.5rem_1fr_4.5rem_4.5rem_2.75rem]" : "grid-cols-[2.5rem_1fr_6rem_2.75rem]";

  /** Placeholder for set i: the matching set last time, else the set above. */
  const hint = (index: number): SetValues | null => {
    const previous = previousFor(item.previous, item.sets, index);
    if (previous) return previous;
    const above = item.sets[index - 1];
    return above && (above.reps !== null || above.seconds !== null) ? above : null;
  };

  return (
    <section
      className={`rounded-card bg-ground p-3 shadow-card ring-1 ring-rule ${
        item.superset !== null ? "border-l-4 border-pink-bright" : ""
      }`}
    >
      <header className="flex items-center gap-3 pb-2">
        <button onClick={() => setInfo(true)} className="flex min-w-0 flex-1 items-center gap-3 text-start">
          <ExerciseThumb exercise={exercise} size="size-11" />
          <span className="min-w-0">
            <span className="block truncate text-lg font-extrabold text-pink">{exercise.name}</span>
            {item.superset !== null && <span className="block text-xs font-extrabold tracking-wide text-muted uppercase">Superset</span>}
          </span>
        </button>
        <button onClick={() => setMenu(true)} aria-label={`${exercise.name} options`} className="grid size-11 place-items-center rounded-full text-muted active:bg-blush">
          <DotsIcon className="size-6" />
        </button>
      </header>

      {notesOpen && (
        <textarea
          defaultValue={item.notes ?? ""}
          onBlur={(event) => setExerciseNotes(item.id, event.target.value)}
          placeholder="Notes: seat height, grip, how it felt…"
          rows={2}
          className="mb-2 w-full resize-none rounded-xl bg-blush px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-pink"
        />
      )}

      <div className={`grid ${grid} items-center gap-x-2 px-1 pb-1 text-xs font-extrabold tracking-wide text-muted uppercase`}>
        <span className="text-center">Set</span>
        <span>Previous</span>
        {columns.map((c) => (
          <span key={c.key} className="text-center">
            {c.label}
          </span>
        ))}
        <span className="sr-only">Done</span>
      </div>

      <ol className="flex flex-col gap-1">
        {item.sets.map((set, index) => (
          <SetLine
            key={set.id}
            set={set}
            label={setLabel(item.sets, index)}
            previous={describeSet(exercise.kind, previousFor(item.previous, item.sets, index) ?? { weight: null, reps: null, seconds: null, distance: null }) || "0"}
            hint={hint(index)}
            kind={exercise.kind}
            grid={grid}
          />
        ))}
      </ol>

      <button onClick={() => addSet(item.id)} className="mt-2 flex min-h-10 w-full items-center justify-center gap-1 rounded-xl bg-blush text-sm font-extrabold text-ink active:bg-pink-soft">
        <PlusIcon className="size-4" />
        Add set
      </button>

      <Sheet open={menu} onClose={() => setMenu(false)} title={exercise.name}>
        <SheetButton
          onClick={() => {
            setNotesOpen(true);
            setMenu(false);
          }}
        >
          {item.notes ? "Edit note" : "Add a note"}
        </SheetButton>
        <SheetButton
          disabled={last && item.superset === null}
          onClick={() => {
            toggleSupersetWithNext(item.id);
            setMenu(false);
          }}
        >
          {item.superset !== null ? "Remove from superset" : "Superset with next exercise"}
        </SheetButton>
        <SheetButton disabled={first} onClick={() => moveWorkoutExercise(item.id, -1).then(() => setMenu(false))}>
          Move up
        </SheetButton>
        <SheetButton disabled={last} onClick={() => moveWorkoutExercise(item.id, 1).then(() => setMenu(false))}>
          Move down
        </SheetButton>
        <SheetButton
          danger
          onClick={async () => {
            setMenu(false);
            if (item.sets.some((s) => s.done)) {
              const ok = await confirm({
                title: `Remove ${exercise.name}?`,
                message: "Its sets are removed from this workout too.",
                action: "Remove exercise",
                danger: true,
              });
              if (!ok) return;
            }
            removeWorkoutExercise(item.id);
          }}
        >
          Remove exercise
        </SheetButton>
      </Sheet>

      <Sheet open={info} onClose={() => setInfo(false)} title={exercise.name} tall>
        {info && (
          <div className="p-5">
            <ExerciseInfo exercise={exercise} />
          </div>
        )}
      </Sheet>
    </section>
  );
}

/** "W", "D", "F" for warm-up, drop and failure sets; working sets count
 *  1, 2, 3… skipping warm-ups. */
function setLabel(sets: SetRow[], index: number) {
  const type = sets[index].type as SetType;
  if (type === "warmup") return "W";
  if (type === "drop") return "D";
  if (type === "failure") return "F";
  return String(sets.slice(0, index + 1).filter((s) => s.type !== "warmup").length);
}

const TYPE_STYLES: Record<SetType, string> = {
  normal: "text-ink",
  warmup: "text-muted",
  drop: "text-pink",
  failure: "text-red",
};

/* ----------------------------------------------------------------- one set */

function SetLine({
  set,
  label,
  previous,
  hint,
  kind,
  grid,
}: {
  set: SetRow;
  label: string;
  previous: string;
  hint: SetValues | null;
  kind: Kind;
  grid: string;
}) {
  const [menu, setMenu] = useState(false);
  const [shake, setShake] = useState(false);
  const columns = COLUMNS[kind];

  const row = useRef<HTMLLIElement>(null);

  /** Ticking takes what is typed in the fields, even if it hasn't been saved
   *  yet, and fills any empty one from its placeholder, like Hevy — so
   *  repeating last session is one tap per set. */
  const celebrate = useCelebrateRecord();
  const toggle = async () => {
    if (set.done) return updateSet(set.id, { done: false });
    const values: Partial<SetValues> = {};
    for (const { key, label, time } of columns) {
      const input = row.current?.querySelector<HTMLInputElement>(`input[data-field="${label}"]`);
      const typed = input ? parseField(input.value, time) : null;
      // Empty boxes show 0, so an untouched one counts as 0 — except the
      // field the set is about (reps, or time), which she has to fill.
      const value = typed ?? set[key] ?? hint?.[key] ?? (REQUIRED[kind].includes(key) ? null : 0);
      values[key] = key === "reps" && value !== null ? Math.round(value) : value;
    }
    if (REQUIRED[kind].some((key) => values[key] === null)) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    await updateSet(set.id, { ...values, done: true });
    const { exercise, records } = recordsForSet(set.id);
    if (records.length) celebrate(exercise, records);
  };

  return (
    <li ref={row} className={`grid ${grid} items-center gap-x-2 rounded-xl px-1 py-1 transition-colors ${set.done ? "bg-pink-soft" : ""}`}>
      <button
        onClick={() => setMenu(true)}
        aria-label={`Set ${label} options`}
        className={`h-10 rounded-xl text-center text-base font-black ${set.done ? "" : "bg-blush"} ${TYPE_STYLES[set.type as SetType] ?? ""}`}
      >
        {label}
      </button>
      <span className="truncate text-sm font-bold text-muted">{previous}</span>
      {columns.map((c) => (
        <SetField
          key={c.key}
          label={c.label}
          value={set[c.key]}
          placeholder={hint?.[c.key] ?? null}
          time={c.time}
          decimal={c.decimal}
          done={set.done}
          onCommit={(value) => updateSet(set.id, { [c.key]: c.key === "reps" && value !== null ? Math.round(value) : value })}
        />
      ))}
      <button
        onClick={toggle}
        aria-label={set.done ? "Mark set not done" : "Mark set done"}
        aria-pressed={set.done}
        className={`grid size-10 place-items-center rounded-xl transition ${
          set.done ? "bg-pink text-white" : "bg-blush text-muted"
        } ${shake ? "animate-[shake_0.35s]" : ""}`}
      >
        <CheckIcon className="size-6" strokeWidth={3} />
      </button>

      <Sheet open={menu} onClose={() => setMenu(false)} title={`Set ${label}`}>
        {(
          [
            ["normal", "Working set"],
            ["warmup", "Warm-up"],
            ["drop", "Drop set"],
            ["failure", "To failure"],
          ] as [SetType, string][]
        ).map(([type, name]) => (
          <SheetButton
            key={type}
            onClick={() => updateSet(set.id, { type }).then(() => setMenu(false))}
            aria-pressed={set.type === type}
          >
            <span className={`w-6 text-center font-black ${TYPE_STYLES[type]}`}>{type === "normal" ? "1" : type[0].toUpperCase()}</span>
            <span className="flex-1">{name}</span>
            {set.type === type && <CheckIcon className="size-5 text-pink" />}
          </SheetButton>
        ))}
        {kind !== "cardio" && kind !== "duration" && (
          <div className="border-b border-rule px-5 py-3">
            <p className="pb-2 text-sm font-extrabold text-muted">Effort (RPE)</p>
            <div className="flex flex-wrap gap-2">
              {[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((rpe) => (
                <button
                  key={rpe}
                  onClick={() => updateSet(set.id, { rpe: set.rpe === rpe ? null : rpe })}
                  aria-pressed={set.rpe === rpe}
                  className={`min-h-10 min-w-11 rounded-full px-3 text-sm font-bold ${set.rpe === rpe ? "bg-pink text-white" : "bg-blush"}`}
                >
                  {rpe}
                </button>
              ))}
            </div>
          </div>
        )}
        <SheetButton
          danger
          onClick={() => {
            setMenu(false);
            deleteSet(set.id);
          }}
        >
          Delete set
        </SheetButton>
      </Sheet>
    </li>
  );
}
