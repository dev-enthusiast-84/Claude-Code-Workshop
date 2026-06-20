"use client";

import { useEffect, useId, useRef, useState } from "react";
import { type NutritionItem, isValidBarcode } from "@calorie/core";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { MacroPills } from "@/components/ui/MacroPills";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";

export default function BarcodeLookup({
  onAddItem,
}: {
  onAddItem: (item: NutritionItem) => Promise<void> | void;
}) {
  const fieldId = useId();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [item, setItem] = useState<NutritionItem | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [adding, setAdding] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const valid = isValidBarcode(code);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setLoading(true);
    setError(null);
    setItem(null);
    setNotFound(false);
    try {
      const res = await fetch(
        `/api/barcode?code=${encodeURIComponent(code.trim())}`
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Lookup failed (${res.status}).`);
      }
      const body = (await res.json()) as { item: NutritionItem | null };
      if (!isMountedRef.current) return;
      if (body.item) {
        setItem(body.item);
      } else {
        setNotFound(true);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Could not look up that barcode. Please try again."
      );
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  async function handleAdd() {
    if (!item) return;
    setAdding(true);
    try {
      await onAddItem(item);
    } finally {
      if (isMountedRef.current) setAdding(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleLookup} className="space-y-3">
        <label htmlFor={fieldId} className="sr-only">
          Barcode number
        </label>
        <Input
          id={fieldId}
          value={code}
          onChange={(e) =>
            setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 14))
          }
          inputMode="numeric"
          autoComplete="off"
          leading={<SearchIcon className="h-4 w-4" />}
          placeholder="Enter a barcode number"
        />
        <Button type="submit" fullWidth loading={loading} disabled={!valid}>
          {!loading && <SearchIcon className="h-4 w-4" />}
          {loading ? "Looking up..." : "Look up"}
        </Button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {notFound && (
        <p className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-muted">
          No product found for that barcode.
        </p>
      )}

      {item && (
        <div className="animate-fade-in">
          <Card className="flex items-center justify-between gap-3 p-3">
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
              loading={adding}
              onClick={handleAdd}
            >
              {!adding && <PlusIcon className="h-4 w-4" />}
              {adding ? "Adding" : "Add to log"}
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}
