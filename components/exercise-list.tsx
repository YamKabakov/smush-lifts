"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  MUSCLE_GROUPS,
  POPULAR,
  allExercises,
  equipmentLabel,
  groupOf,
  matches,
  muscleLabel,
  type Exercise,
  type MuscleGroup,
} from "@/lib/exercises";
import { useQuery } from "@/lib/store";
import { recentExerciseIds } from "@/lib/workouts";
import { ExerciseThumb } from "./exercise-thumb";
import { SearchIcon } from "./icons";

/**
 * Search box, muscle chips and the list — the library tab and the picker
 * both use it. `row` renders each exercise's trailing control (a link
 * chevron, a checkbox).
 */
export function ExerciseList({
  onSelect,
  trailing,
  selected,
  header,
}: {
  onSelect: (exercise: Exercise) => void;
  trailing?: (exercise: Exercise) => ReactNode;
  selected?: Set<string>;
  /** Shown between the filters and the list, e.g. a "new exercise" row. */
  header?: ReactNode;
}) {
  const exercises = useQuery(() => ({ all: allExercises(), recent: recentExerciseIds() }), []);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<MuscleGroup | "cardio" | "mine" | null>(null);

  /** Her recent exercises, then the staples, then everything A–Z — as
   *  sections when browsing, as a ranking when searching. */
  const sections = useMemo(() => {
    if (!exercises) return [];
    const matching = exercises.all.filter((e) => {
      if (query && !matches(e, query)) return false;
      if (group === "mine") return e.custom;
      if (group === "cardio") return e.kind === "cardio";
      if (group) return e.primary.some((m) => groupOf(m) === group);
      return true;
    });
    if (group === "mine") return [{ title: null, items: matching }];
    const byId = new Map(matching.map((e) => [e.id, e]));
    const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((e): e is Exercise => Boolean(e));
    const recent = pick(exercises.recent);
    const popular = pick(POPULAR.filter((id) => !exercises.recent.includes(id)));
    const featured = new Set([...recent, ...popular].map((e) => e.id));
    const rest = matching.filter((e) => !featured.has(e.id));
    if (query) return [{ title: null, items: [...recent, ...popular, ...rest] }];
    return [
      { title: "Recent", items: recent },
      { title: "Popular", items: popular },
      { title: "All exercises", items: rest },
    ].filter((s) => s.items.length);
  }, [exercises, query, group]);
  const empty = exercises && sections.every((s) => s.items.length === 0);

  const chips: [typeof group, string][] = [
    [null, "All"],
    ...Object.entries(MUSCLE_GROUPS).map(([key, g]) => [key as MuscleGroup, g.label] as [MuscleGroup, string]),
    ["cardio", "Cardio"],
    ["mine", "Mine"],
  ];

  return (
    <>
      <div className="sticky top-0 z-10 bg-ground/95 pb-2 backdrop-blur">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl bg-blush px-4">
          <SearchIcon className="size-5 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search exercises"
            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-muted"
          />
        </label>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pt-3 [scrollbar-width:none]">
          {chips.map(([key, label]) => (
            <button
              key={label}
              onClick={() => setGroup(key)}
              aria-pressed={group === key}
              className={`min-h-9 shrink-0 rounded-full px-4 text-sm font-bold ${
                group === key ? "bg-pink text-white" : "bg-blush text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {header}

      {empty && <p className="py-10 text-center text-muted">No exercises match. Try fewer words, or add your own.</p>}

      {sections.map((section) => (
        <section key={section.title ?? "results"}>
          {section.title && (
            <h2 className="pt-4 pb-1 text-sm font-extrabold tracking-wide text-muted uppercase">{section.title}</h2>
          )}
          <ul>
            {section.items.map((exercise) => (
              <li key={exercise.id}>
                <button
                  onClick={() => onSelect(exercise)}
                  className={`flex min-h-16 w-full items-center gap-3 border-b border-rule py-2 text-start ${
                    selected?.has(exercise.id) ? "bg-blush" : ""
                  }`}
                >
                  <ExerciseThumb exercise={exercise} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{exercise.name}</span>
                    <span className="block truncate text-sm text-muted">{describe(exercise)}</span>
                  </span>
                  {trailing?.(exercise)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function describe(exercise: Exercise) {
  const muscle = exercise.primary[0];
  return [muscle && muscleLabel(muscle), equipmentLabel(exercise.equipment), exercise.custom && "Yours"]
    .filter(Boolean)
    .join(" · ");
}
