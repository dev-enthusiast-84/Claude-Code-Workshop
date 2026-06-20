"use client";

import { useId, useState } from "react";
import {
  normalizeFood,
  validateFood,
  type NewFoodInput,
} from "@calorie/core";
import { Button, Input, PlusIcon } from "@/components/ui";

type FieldKey = keyof NewFoodInput;

const NUMERIC_FIELDS: { key: FieldKey; label: string }[] = [
  { key: "baseGrams", label: "Base grams" },
  { key: "calories", label: "Calories" },
  { key: "protein", label: "Protein (g)" },
  { key: "carbs", label: "Carbs (g)" },
  { key: "fat", label: "Fat (g)" },
];

// Optional micronutrient fields (fiber/sugar in grams, sodium in mg).
const MICRO_FIELDS: { key: FieldKey; label: string }[] = [
  { key: "fiber", label: "Fiber (g)" },
  { key: "sugar", label: "Sugar (g)" },
  { key: "sodium", label: "Sodium (mg)" },
];

const EMPTY: Record<FieldKey, string> = {
  name: "",
  servingSize: "",
  baseGrams: "",
  calories: "",
  protein: "",
  carbs: "",
  fat: "",
  fiber: "",
  sugar: "",
  sodium: "",
};

export default function AddFoodForm({
  onCreate,
}: {
  onCreate: (input: NewFoodInput) => Promise<void> | void;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<FieldKey, string>>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  function set(key: FieldKey, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const candidate: Partial<NewFoodInput> = {
      name: values.name,
      servingSize: values.servingSize,
      baseGrams: values.baseGrams === "" ? undefined : Number(values.baseGrams),
      calories: values.calories === "" ? undefined : Number(values.calories),
      protein: values.protein === "" ? undefined : Number(values.protein),
      carbs: values.carbs === "" ? undefined : Number(values.carbs),
      fat: values.fat === "" ? undefined : Number(values.fat),
      fiber: values.fiber === "" ? undefined : Number(values.fiber),
      sugar: values.sugar === "" ? undefined : Number(values.sugar),
      sodium: values.sodium === "" ? undefined : Number(values.sodium),
    };
    const result = validateFood(candidate);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onCreate(normalizeFood(candidate));
      setValues(EMPTY);
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2"
      >
        <span className="flex items-center gap-2">
          <PlusIcon className="h-4 w-4 text-brand-fg" />
          Add a custom food
        </span>
        <span
          className={`text-subtle transition-transform duration-200 ${open ? "rotate-45" : ""}`}
          aria-hidden="true"
        >
          <PlusIcon className="h-4 w-4" />
        </span>
      </button>

      {open && (
        <form
          id={panelId}
          onSubmit={handleSubmit}
          className="animate-fade-in space-y-3 border-t border-border px-4 py-4"
        >
          <div>
            <label htmlFor={`${panelId}-name`} className="sr-only">
              Name
            </label>
            <Input
              id={`${panelId}-name`}
              placeholder="Name"
              value={values.name}
              invalid={!!errors.name}
              onChange={(e) => set("name", e.target.value)}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-danger">{errors.name}</p>
            )}
          </div>
          <div>
            <label htmlFor={`${panelId}-serving`} className="sr-only">
              Serving size
            </label>
            <Input
              id={`${panelId}-serving`}
              placeholder="Serving size (e.g. 1 cup (100 g))"
              value={values.servingSize}
              invalid={!!errors.servingSize}
              onChange={(e) => set("servingSize", e.target.value)}
            />
            {errors.servingSize && (
              <p className="mt-1 text-xs text-danger">{errors.servingSize}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {NUMERIC_FIELDS.map(({ key, label }) => (
              <div key={key}>
                <label htmlFor={`${panelId}-${key}`} className="sr-only">
                  {label}
                </label>
                <Input
                  id={`${panelId}-${key}`}
                  type="number"
                  step="any"
                  inputMode="decimal"
                  placeholder={label}
                  value={values[key]}
                  invalid={!!errors[key]}
                  onChange={(e) => set(key, e.target.value)}
                />
                {errors[key] && (
                  <p className="mt-1 text-xs text-danger">{errors[key]}</p>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-2xs uppercase tracking-wide text-subtle">
              Micronutrients (optional)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {MICRO_FIELDS.map(({ key, label }) => (
                <div key={key}>
                  <label htmlFor={`${panelId}-${key}`} className="sr-only">
                    {label}
                  </label>
                  <Input
                    id={`${panelId}-${key}`}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder={label}
                    value={values[key]}
                    invalid={!!errors[key]}
                    onChange={(e) => set(key, e.target.value)}
                  />
                  {errors[key] && (
                    <p className="mt-1 text-xs text-danger">{errors[key]}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Saving..." : "Create food"}
          </Button>
        </form>
      )}
    </div>
  );
}
