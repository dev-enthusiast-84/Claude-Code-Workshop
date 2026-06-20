"use client";

import { useEffect, useRef, useState } from "react";
import {
  type NutritionItem,
  type NutritionResult,
} from "@calorie/core";
import Spinner from "@/components/Spinner";
import {
  Button,
  CameraIcon,
  MacroPills,
  PlusIcon,
} from "@/components/ui";

export default function PhotoLookup({
  onAddItems,
}: {
  onAddItems: (items: NutritionItem[]) => Promise<void> | void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NutritionResult | null>(null);
  const [selected, setSelected] = useState<boolean[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Manage the object URL lifecycle for the preview.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleSelectFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setResult(null);
    setSelected([]);
    setError(null);
  }

  async function handleAnalyze() {
    if (!file) {
      setError("Please choose a photo first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/nutrition/image", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Analysis failed (${res.status}).`);
      }
      const data = (await res.json()) as NutritionResult;
      if (!isMountedRef.current) return;
      setResult(data);
      setSelected(data.items.map(() => true));
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "Could not analyze the photo. Please try again."
      );
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }

  function toggle(index: number) {
    setSelected((prev) => prev.map((v, i) => (i === index ? !v : v)));
  }

  async function handleAddSelected() {
    if (!result) return;
    const items = result.items.filter((_, i) => selected[i]);
    if (items.length === 0) return;
    setAdding(true);
    try {
      await onAddItems(items);
    } finally {
      if (isMountedRef.current) setAdding(false);
    }
  }

  const selectedCount = selected.filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Preview of the meal you uploaded"
            className="max-h-64 w-full rounded-2xl border border-border object-cover"
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface-2/50 px-6 py-10 text-center transition-colors hover:border-border-strong hover:bg-surface-hover"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-hover text-muted">
              <CameraIcon className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold text-foreground">
              Upload a meal photo
            </span>
            <span className="text-xs text-muted">
              Snap or choose a picture to identify what&apos;s on your plate.
            </span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleSelectFile}
          aria-label="Choose a meal photo"
          className="sr-only"
        />

        {previewUrl && (
          <Button
            variant="secondary"
            fullWidth
            onClick={() => inputRef.current?.click()}
          >
            Choose a different photo
          </Button>
        )}

        <Button
          fullWidth
          onClick={handleAnalyze}
          loading={loading}
          disabled={!file}
        >
          {!loading && <CameraIcon className="h-4 w-4" />}
          {loading ? "Analyzing..." : "Analyze photo"}
        </Button>
      </div>

      {loading && <Spinner label="Analyzing photo..." />}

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
            {result.items.map((item, i) => {
              const checked = selected[i] ?? false;
              return (
                <label
                  key={`${item.name}-${i}`}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-colors ${
                    checked
                      ? "border-brand/50 bg-brand/5"
                      : "border-border bg-surface hover:bg-surface-2"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(i)}
                    className="h-4 w-4 shrink-0 accent-[rgb(var(--c-brand))]"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-subtle">
                      {item.servingSize}
                    </p>
                    <MacroPills
                      className="mt-1"
                      calories={item.calories}
                      protein={item.protein}
                      carbs={item.carbs}
                      fat={item.fat}
                    />
                  </div>
                </label>
              );
            })}
          </div>
          <Button
            fullWidth
            onClick={handleAddSelected}
            loading={adding}
            disabled={selectedCount === 0}
          >
            {!adding && <PlusIcon className="h-4 w-4" />}
            {adding
              ? "Adding..."
              : `Add selected${selectedCount ? ` (${selectedCount})` : ""}`}
          </Button>
        </div>
      )}
    </div>
  );
}
