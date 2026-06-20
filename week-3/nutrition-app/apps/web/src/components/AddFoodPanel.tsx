"use client";

import { useState } from "react";
import type {
  Food,
  MealCategory,
  NewFoodInput,
  NutritionItem,
} from "@calorie/core";
import SearchBar from "@/components/SearchBar";
import FoodList from "@/components/FoodList";
import AddFoodForm from "@/components/AddFoodForm";
import TextLookup from "@/components/TextLookup";
import PhotoLookup from "@/components/PhotoLookup";
import BarcodeLookup from "@/components/BarcodeLookup";
import CategorySelector from "@/components/CategorySelector";
import {
  CameraIcon,
  FoodListSkeleton,
  ListIcon,
  LockIcon,
  LockOverlay,
  SparkleIcon,
  Tabs,
  type TabItem,
} from "@/components/ui";

type Mode = "quick" | "text" | "photo" | "barcode";

function BarcodeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 5v14M8 5v14M11 5v14M14 5v14M17 5v14M20 5v14" />
    </svg>
  );
}

const TABS: TabItem<Mode>[] = [
  { key: "quick", label: "Quick add", icon: <ListIcon className="h-4 w-4" /> },
  { key: "text", label: "Describe", icon: <SparkleIcon className="h-4 w-4" /> },
  { key: "photo", label: "Photo", icon: <CameraIcon className="h-4 w-4" /> },
  { key: "barcode", label: "Barcode", icon: <BarcodeIcon className="h-4 w-4" /> },
];

const PREMIUM_TABS: TabItem<Mode>[] = TABS.map((t) =>
  t.key === "text" || t.key === "photo"
    ? { ...t, icon: <LockIcon className="h-4 w-4" /> }
    : t
);

export default function AddFoodPanel({
  foods,
  loading,
  searchText,
  searching,
  category,
  isGuest = false,
  onSearchChange,
  onCategoryChange,
  onAdd,
  onDeleteFood,
  onCreateFood,
  onAddItem,
  onAddItems,
  onUpgrade,
}: {
  foods: Food[];
  loading: boolean;
  searchText: string;
  searching: boolean;
  category: MealCategory;
  isGuest?: boolean;
  onSearchChange: (value: string) => void;
  onCategoryChange: (category: MealCategory) => void;
  onAdd: (food: Food) => void;
  onDeleteFood: (id: string) => void;
  onCreateFood: (input: NewFoodInput) => Promise<void> | void;
  onAddItem: (item: NutritionItem) => Promise<void> | void;
  onAddItems: (items: NutritionItem[]) => Promise<void> | void;
  onUpgrade?: () => void;
}) {
  const [mode, setMode] = useState<Mode>("quick");

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Add food
        </h2>
        {mode === "quick" && !loading && (
          <span className="text-2xs tabular-nums text-subtle">
            {foods.length} food{foods.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      <Tabs
        aria-label="Add food method"
        items={isGuest ? PREMIUM_TABS : TABS}
        value={mode}
        onChange={setMode}
      />

      {/* Meal-category target for everything added from this panel. */}
      <div className="space-y-1.5">
        <p className="text-2xs font-medium uppercase tracking-wide text-subtle">
          Adding to
        </p>
        <CategorySelector value={category} onChange={onCategoryChange} />
      </div>

      {mode === "quick" && (
        <div className="space-y-4">
          <SearchBar value={searchText} onChange={onSearchChange} />
          <AddFoodForm onCreate={onCreateFood} />
          {loading ? (
            <FoodListSkeleton />
          ) : (
            <FoodList
              foods={foods}
              onAdd={onAdd}
              onDeleteFood={onDeleteFood}
              searching={searching}
            />
          )}
        </div>
      )}

      {mode === "text" && (
        <LockOverlay
          locked={isGuest}
          title="AI food lookup is premium"
          description="Create a free account to describe meals in plain English and get instant nutrition."
          onUpgrade={onUpgrade}
        >
          <TextLookup onAddItem={onAddItem} />
        </LockOverlay>
      )}

      {mode === "photo" && (
        <LockOverlay
          locked={isGuest}
          title="Photo lookup is premium"
          description="Create a free account to snap a meal and let AI identify what's on your plate."
          onUpgrade={onUpgrade}
        >
          <PhotoLookup onAddItems={onAddItems} />
        </LockOverlay>
      )}

      {mode === "barcode" && <BarcodeLookup onAddItem={onAddItem} />}
    </section>
  );
}
