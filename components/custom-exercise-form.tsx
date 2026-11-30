"use client";

import { useState } from "react";
import { createCustomExercise, updateCustomExercise } from "@/lib/custom-exercises";
import { EQUIPMENT_LABELS, KIND_LABELS, KINDS, MUSCLE_GROUPS, type Kind, type MuscleGroup } from "@/lib/exercises";
import { PrimaryButton } from "./ui";

type Values = { name: string; kind: Kind; muscle: MuscleGroup | null; equipment: string | null };

/** Name, what a set records, muscle group and equipment — enough to log it
 *  and find it again. */
export function CustomExerciseForm({
  initial,
  id,
  onSaved,
}: {
  initial?: Partial<Values>;
  /** Editing this custom exercise; otherwise a new one is created. */
  id?: string;
  onSaved: (id: string) => void;
}) {
  const [values, setValues] = useState<Values>({
    name: initial?.name ?? "",
    kind: initial?.kind ?? "weight",
    muscle: initial?.muscle ?? null,
    equipment: initial?.equipment ?? null,
  });
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) return;
    if (id) {
      await updateCustomExercise(id, { ...values, name: values.name.trim() });
      onSaved(id);
    } else {
      onSaved(await createCustomExercise(values));
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 p-5">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-extrabold text-muted">Name</span>
        <input
          autoFocus={!id}
          value={values.name}
          onChange={(event) => set("name", event.target.value)}
          placeholder="e.g. Hip Abduction Machine"
          className="min-h-12 rounded-2xl bg-blush px-4 text-base font-bold outline-none focus:ring-2 focus:ring-pink"
        />
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="pb-1.5 text-sm font-extrabold text-muted">Each set records</legend>
        <div className="flex flex-col gap-2">
          {KINDS.map((kind) => (
            <Choice key={kind} on={values.kind === kind} onClick={() => set("kind", kind)}>
              {KIND_LABELS[kind]}
            </Choice>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="pb-1.5 text-sm font-extrabold text-muted">Muscle group</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(MUSCLE_GROUPS).map(([key, group]) => (
            <Chip key={key} on={values.muscle === key} onClick={() => set("muscle", values.muscle === key ? null : (key as MuscleGroup))}>
              {group.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="pb-1.5 text-sm font-extrabold text-muted">Equipment</legend>
        <div className="flex flex-wrap gap-2">
          {["machine", "cable", "dumbbell", "barbell", "body only", "kettlebells", "bands", "other"].map((key) => (
            <Chip key={key} on={values.equipment === key} onClick={() => set("equipment", values.equipment === key ? null : key)}>
              {EQUIPMENT_LABELS[key]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <PrimaryButton type="submit" disabled={!values.name.trim()}>
        {id ? "Save" : "Add exercise"}
      </PrimaryButton>
    </form>
  );
}

function Choice({ on, children, ...props }: { on: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`min-h-12 rounded-2xl px-4 text-start font-bold ${on ? "bg-pink text-white" : "bg-blush text-ink"}`}
      {...props}
    >
      {children}
    </button>
  );
}

function Chip({ on, children, ...props }: { on: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`min-h-10 rounded-full px-4 text-sm font-bold ${on ? "bg-pink text-white" : "bg-blush text-ink"}`}
      {...props}
    >
      {children}
    </button>
  );
}
