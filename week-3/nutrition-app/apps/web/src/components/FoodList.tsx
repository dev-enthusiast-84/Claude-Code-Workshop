"use client";

import { memo, useCallback } from "react";
import { type Food } from "@calorie/core";
import {
  Badge,
  Button,
  EmptyState,
  MacroPills,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/ui";

const FoodCard = memo(function FoodCard({
  food,
  onAdd,
  onDeleteFood,
}: {
  food: Food;
  onAdd: (food: Food) => void;
  onDeleteFood: (id: string) => void;
}) {
  const handleAdd = useCallback(() => onAdd(food), [food, onAdd]);
  const handleDelete = useCallback(
    () => onDeleteFood(food.id),
    [food.id, onDeleteFood]
  );

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-card transition-all duration-150 hover:border-border-strong hover:bg-surface-2">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">{food.name}</h3>
            {food.isCustom && <Badge tone="info">custom</Badge>}
          </div>
          {food.isCustom && (
            <button
              type="button"
              aria-label={`Delete ${food.name}`}
              onClick={handleDelete}
              className="-mr-1 -mt-1 rounded-md p-1 text-subtle opacity-0 transition-all hover:bg-surface-hover hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-0.5 text-xs text-subtle">{food.servingSize}</p>
        <MacroPills
          className="mt-2"
          calories={food.calories}
          protein={food.protein}
          carbs={food.carbs}
          fat={food.fat}
        />
      </div>
      <Button
        variant="soft"
        size="sm"
        fullWidth
        onClick={handleAdd}
        className="mt-3"
      >
        <PlusIcon className="h-4 w-4" />
        Add
      </Button>
    </div>
  );
});

function FoodList({
  foods,
  onAdd,
  onDeleteFood,
  searching,
}: {
  foods: Food[];
  onAdd: (food: Food) => void;
  onDeleteFood: (id: string) => void;
  searching?: boolean;
}) {
  if (foods.length === 0) {
    return (
      <EmptyState
        icon={<SearchIcon />}
        title={searching ? "No matching foods" : "No foods yet"}
        description={
          searching
            ? "Try a different search term, or add a custom food above."
            : "Add a custom food, or describe a meal to look it up."
        }
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {foods.map((food) => (
        <FoodCard
          key={food.id}
          food={food}
          onAdd={onAdd}
          onDeleteFood={onDeleteFood}
        />
      ))}
    </div>
  );
}

export default memo(FoodList);
