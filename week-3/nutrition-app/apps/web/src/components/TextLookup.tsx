"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  type NutritionItem,
  type NutritionResult,
} from "@calorie/core";
import Spinner from "@/components/Spinner";
import {
  Button,
  Card,
  MacroPills,
  PlusIcon,
  SparkleIcon,
  Textarea,
} from "@/components/ui";

export default function TextLookup({
  onAddItem,
}: {
  onAddItem: (item: NutritionItem) => Promise<void> | void;
}) {
  const fieldId = useId();
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NutritionResult | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const text = description.trim();
    if (!text) {
      setError("Please describe what you ate.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/nutrition/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Lookup failed (${res.status}).`);
      }
      const data = (await res.json()) as NutritionResult;
      if (!isMountedRef.current) return;
      setResult(data);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Could not look up nutrition. Please try again."
      );
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  async function handleAdd(item: NutritionItem, index: number) {
    setAdding(index);
    try {
      await onAddItem(item);
    } finally {
      if (isMountedRef.current) setAdding(null);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleLookup} className="space-y-3">
        <label htmlFor={fieldId} className="sr-only">
          Describe your meal
        </label>
        <Textarea
          id={fieldId}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="e.g. grilled chicken with rice and salad"
        />
        <Button type="submit" fullWidth loading={loading}>
          {!loading && <SparkleIcon className="h-4 w-4" />}
          {loading ? "Looking up..." : "Look up nutrition"}
        </Button>
      </form>

      {loading && <Spinner />}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="animate-fade-in space-y-3">
          {result.note && (
            <p className="text-xs italic text-subtle">{result.note}</p>
          )}
          <div className="space-y-2">
            {result.items.map((item, i) => (
              <Card
                key={`${item.name}-${i}`}
                className="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-foreground">
                    {item.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-subtle">{item.servingSize}</p>
                  <MacroPills
                    className="mt-1"
                    calories={item.calories}
                    protein={item.protein}
                    carbs={item.carbs}
                    fat={item.fat}
                  />
                </div>
                <Button
                  variant="soft"
                  size="sm"
                  className="shrink-0"
                  loading={adding === i}
                  onClick={() => handleAdd(item, i)}
                >
                  {adding !== i && <PlusIcon className="h-4 w-4" />}
                  {adding === i ? "Adding" : "Add"}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
