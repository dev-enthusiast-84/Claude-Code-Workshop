import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import {
  entryTotals,
  formatEnergy,
  groupByCategory,
  MEAL_CATEGORIES,
  roundMacro,
  type EnergyUnit,
  type LogEntry,
  type MealCategory,
  type Unit,
  type UnitSystem,
} from "@calorie/core";
import { QuantityControl } from "./QuantityControl";
import { Card, EmptyState, SectionHeader, SkeletonRows } from "@/components/ui";

interface MealLogProps {
  entries: LogEntry[];
  loading?: boolean;
  dateLabel: string;
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onChangeCategory: (entryId: string, category: MealCategory) => void;
  onRemove: (entryId: string) => void;
  onClear: () => void;
  /** Display units for gram-mode amounts. Defaults to metric. */
  unitSystem?: UnitSystem;
  /** Display unit for energy figures. Defaults to kcal. */
  energyUnit?: EnergyUnit;
}

/** Compact category chooser shown on each entry card. */
const CategoryChips = memo(function CategoryChips({
  value,
  onChange,
}: {
  value: MealCategory;
  onChange: (category: MealCategory) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1.5">
      {MEAL_CATEGORIES.map((c) => {
        const active = c.id === value;
        return (
          <Pressable
            key={c.id}
            onPress={() => onChange(c.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Move to ${c.label}`}
            hitSlop={4}
            style={({ pressed }) => ({ opacity: pressed && !active ? 0.6 : 1 })}
            className={`flex-row items-center gap-1 rounded-pill border px-2.5 py-1 ${
              active
                ? "border-brand bg-brand-soft"
                : "border-line bg-surface-subtle"
            }`}
          >
            <Text className="text-micro">{c.emoji}</Text>
            <Text
              className={`text-micro font-bold ${
                active ? "text-brand-dark" : "text-content-muted"
              }`}
            >
              {c.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

/** Polished entry card: name, calories, tiny macro row, quantity, category, remove. */
const EntryCard = memo(function EntryCard({
  entry,
  unitSystem,
  energyUnit = "kcal",
  onUpdate,
  onChangeCategory,
  onRemove,
}: {
  entry: LogEntry;
  unitSystem?: UnitSystem;
  energyUnit?: EnergyUnit;
  onUpdate: (entryId: string, unit: Unit, amount: number) => void;
  onChangeCategory: (entryId: string, category: MealCategory) => void;
  onRemove: (entryId: string) => void;
}) {
  const t = entryTotals(entry);
  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-2">
          <Text
            className="text-bodyLg font-bold text-content"
            numberOfLines={1}
          >
            {entry.food.name}
          </Text>
          <Text className="mt-0.5 text-caption font-semibold text-brand-dark">
            {formatEnergy(t.calories, energyUnit)}
          </Text>
        </View>
        <Pressable
          onPress={() => onRemove(entry.entryId)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${entry.food.name} from log`}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          className="h-9 w-9 items-center justify-center rounded-field bg-surface-subtle"
        >
          <Text className="text-bodyLg font-bold text-content-muted">×</Text>
        </Pressable>
      </View>

      {/* Tiny macro row */}
      <View className="mt-2 flex-row gap-3">
        <Text className="text-micro font-semibold text-content-secondary">
          P <Text className="text-content">{roundMacro(t.protein)}g</Text>
        </Text>
        <Text className="text-micro font-semibold text-content-secondary">
          C <Text className="text-content">{roundMacro(t.carbs)}g</Text>
        </Text>
        <Text className="text-micro font-semibold text-content-secondary">
          F <Text className="text-content">{roundMacro(t.fat)}g</Text>
        </Text>
      </View>

      <View className="mt-3">
        <QuantityControl
          unit={entry.unit}
          amount={entry.amount}
          label={entry.food.name}
          unitSystem={unitSystem}
          onChange={(unit, amount) => onUpdate(entry.entryId, unit, amount)}
        />
      </View>

      <View className="mt-3">
        <CategoryChips
          value={entry.category}
          onChange={(c) => onChangeCategory(entry.entryId, c)}
        />
      </View>
    </Card>
  );
});

/** The active day's log, grouped into meal-category sections. */
function MealLogImpl({
  entries,
  loading = false,
  dateLabel,
  onUpdate,
  onChangeCategory,
  onRemove,
  onClear,
  unitSystem,
  energyUnit = "kcal",
}: MealLogProps) {
  const hasEntries = entries.length > 0;
  const groups = groupByCategory(entries);

  return (
    <View className="gap-3 px-gutter">
      <SectionHeader
        title={`${dateLabel}'s meals`}
        subtitle={
          hasEntries
            ? `${entries.length} item${entries.length === 1 ? "" : "s"}`
            : undefined
        }
        action={
          hasEntries ? (
            <Pressable
              onPress={onClear}
              accessibilityRole="button"
              accessibilityLabel="Clear all entries for this day"
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              className="rounded-field bg-danger-soft px-3 py-2"
            >
              <Text className="text-caption font-semibold text-danger-ink">
                Clear day
              </Text>
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <SkeletonRows count={3} />
      ) : !hasEntries ? (
        <EmptyState
          icon="🍽️"
          title="Nothing logged yet"
          description="Add foods below — they'll land in the right meal automatically."
        />
      ) : (
        groups.map((group) => {
          const subtotal = group.entries.reduce(
            (sum, e) => sum + entryTotals(e).calories,
            0
          );
          return (
            <View key={group.category} className="gap-2">
              {/* Section header: emoji + label + kcal subtotal */}
              <View className="mt-1 flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Text className="text-bodyLg">{group.emoji}</Text>
                  <Text className="text-body font-extrabold text-content">
                    {group.label}
                  </Text>
                </View>
                <Text className="text-caption font-bold text-content-secondary">
                  {group.entries.length > 0
                    ? formatEnergy(subtotal, energyUnit)
                    : ""}
                </Text>
              </View>

              {group.entries.length === 0 ? (
                <View className="rounded-card border border-dashed border-line-subtle bg-surface-sunken px-4 py-4">
                  <Text className="text-caption text-content-muted">
                    No {group.label.toLowerCase()} yet — add a food to fill it in.
                  </Text>
                </View>
              ) : (
                group.entries.map((entry) => (
                  <EntryCard
                    key={entry.entryId}
                    entry={entry}
                    unitSystem={unitSystem}
                    energyUnit={energyUnit}
                    onUpdate={onUpdate}
                    onChangeCategory={onChangeCategory}
                    onRemove={onRemove}
                  />
                ))
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

export const MealLog = memo(MealLogImpl);
