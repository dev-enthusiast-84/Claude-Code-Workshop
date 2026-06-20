import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import {
  buildHealthProfile,
  canUse,
  last7Days,
  recommendGoalFromProfile,
  roundCalories,
  suggestHealthyAlternatives,
  lastNDays,
  today,
  UPGRADE_PROMPT,
  type DayMacroTotal,
  type HealthProfile,
  type HealthySwap,
  type LogEntry,
  type PublicUser,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { getGeminiKey } from "@/lib/aiKey";
import { HEALTH_HERO } from "@/lib/imagery";
import { Button, Card, LockBanner, SkeletonRows } from "@/components/ui";
import { MacroBar } from "./MacroBar";
import { HistoryChart } from "./HistoryChart";
import { FoodHistoryChart } from "./FoodHistoryChart";
import { InsightsCard } from "./InsightsCard";

interface HealthViewProps {
  user: PublicUser | null;
  goal: number;
  summary: { date: string; calories: number }[];
  /** Persist a recommended goal (also refreshes the user). */
  onSaveGoal: (goal: number) => Promise<void> | void;
  /** Guest tapping a locked premium action. */
  onUpsell: () => void;
}

/** Compose the short text summary handed to the AI swaps endpoint. */
function buildSummary(profile: HealthProfile): string {
  const top = profile.topFoods
    .map((f) => `${f.name} (${f.count}×, ${f.calories} kcal)`)
    .join(", ");
  return [
    `Days logged this week: ${profile.daysLogged}.`,
    `Average daily intake: ${profile.avgCalories} kcal.`,
    `Macro split — protein ${profile.macroSplit.protein}%, carbs ${profile.macroSplit.carbs}%, fat ${profile.macroSplit.fat}%.`,
    top ? `Most-logged foods: ${top}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The Health view: a 7-day health profile (avg calories, macro split, insights,
 * top foods) plus a bar chart, and two premium actions — AI healthy swaps and a
 * one-tap "Adjust my goal" recommendation.
 */
export function HealthView({
  user,
  goal,
  summary,
  onSaveGoal,
  onUpsell,
}: HealthViewProps) {
  const premium = canUse(user, "history");
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [macroSeries, setMacroSeries] = useState<DayMacroTotal[]>([]);
  const [macroLoading, setMacroLoading] = useState(true);

  const [swaps, setSwaps] = useState<HealthySwap[] | null>(null);
  const [swapsLoading, setSwapsLoading] = useState(false);
  const [swapsError, setSwapsError] = useState<string | null>(null);

  const [goalNote, setGoalNote] = useState<string | null>(null);

  // Load the last 7 days of entries in a single range query.
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      setLoading(true);
      const days = last7Days();
      const rows = await nativeStorage.getEntriesInRange!(
        days[0],
        days[days.length - 1]
      );
      if (active) {
        setEntries(rows);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  // Load the last 30 days of per-day macro totals for the trends chart.
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      setMacroLoading(true);
      const days = lastNDays(30);
      const rows = await nativeStorage.getMacroSummary!(days[0], today());
      if (active) {
        setMacroSeries(rows);
        setMacroLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const profile = useMemo(
    () => buildHealthProfile(entries, goal),
    [entries, goal]
  );

  const handleSuggest = useCallback(async () => {
    setSwapsError(null);
    setSwapsLoading(true);
    try {
      const result = await suggestHealthyAlternatives(
        getGeminiKey(),
        buildSummary(profile)
      );
      setSwaps(result);
    } catch (e) {
      setSwapsError((e as Error).message || "Couldn't fetch suggestions.");
    } finally {
      setSwapsLoading(false);
    }
  }, [profile]);

  const handleAdjustGoal = useCallback(async () => {
    const next = recommendGoalFromProfile(
      profile,
      goal,
      user?.heightCm,
      user?.weightKg
    );
    await onSaveGoal(next);
    setGoalNote(
      next === goal
        ? `Your goal already looks right at ${next} kcal.`
        : `Goal updated to ${next} kcal.`
    );
  }, [profile, goal, user, onSaveGoal]);

  return (
    <View className="gap-4 px-gutter">
      {/* Hero image */}
      <View className="overflow-hidden rounded-card border border-line-subtle">
        <Image
          source={{ uri: HEALTH_HERO }}
          accessibilityLabel="A colorful spread of healthy foods"
          resizeMode="cover"
          style={{ width: "100%", height: 120 }}
        />
      </View>

      {loading ? (
        <Card>
          <SkeletonRows count={4} />
        </Card>
      ) : (
        <>
          {/* Weekly snapshot */}
          <Card>
            <View className="flex-row items-end justify-between">
              <View>
                <Text className="text-micro font-bold uppercase tracking-wide text-content-muted">
                  Avg daily calories
                </Text>
                <Text className="text-display font-extrabold text-content">
                  {roundCalories(profile.avgCalories)}
                </Text>
                <Text className="text-caption text-content-secondary">
                  {profile.daysLogged}{" "}
                  {profile.daysLogged === 1 ? "day" : "days"} logged · goal {goal}{" "}
                  kcal
                </Text>
              </View>
            </View>

            <View className="mt-4">
              <MacroBar
                totals={{
                  calories: profile.avgCalories,
                  protein: profile.avgProtein,
                  carbs: profile.avgCarbs,
                  fat: profile.avgFat,
                  fiber: 0,
                  sugar: 0,
                  sodium: 0,
                }}
              />
            </View>
          </Card>

          {/* History chart */}
          <Card>
            <HistoryChart summary={summary} goal={goal} />
          </Card>

          {/* 30-day macro trends */}
          <Card>
            <FoodHistoryChart series={macroSeries} loading={macroLoading} />
          </Card>

          {/* Streaks & insights (reuses the 30-day macro series) */}
          {!macroLoading ? (
            <Card>
              <InsightsCard series={macroSeries} />
            </Card>
          ) : null}

          {/* Insights */}
          {profile.insights.length > 0 ? (
            <Card>
              <Text className="text-bodyLg font-bold text-content">Insights</Text>
              <View className="mt-2 gap-2">
                {profile.insights.map((insight, i) => (
                  <View key={i} className="flex-row gap-2">
                    <Text className="text-body text-brand-dark">•</Text>
                    <Text className="flex-1 text-body text-content-secondary">
                      {insight}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          ) : null}

          {/* Top foods */}
          {profile.topFoods.length > 0 ? (
            <Card>
              <Text className="text-bodyLg font-bold text-content">
                Top foods
              </Text>
              <View className="mt-2 gap-2">
                {profile.topFoods.map((f) => (
                  <View
                    key={f.name}
                    className="flex-row items-center justify-between"
                  >
                    <Text
                      className="flex-1 pr-3 text-body text-content"
                      numberOfLines={1}
                    >
                      {f.name}
                    </Text>
                    <Text className="text-caption font-semibold text-content-secondary">
                      {f.count}× · {f.calories} kcal
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          ) : null}

          {/* Adjust goal (premium) */}
          {premium ? (
            <Card>
              <Text className="text-bodyLg font-bold text-content">
                Recommend a goal
              </Text>
              <Text className="mt-0.5 text-caption text-content-secondary">
                Blend your recent intake with your body metrics into a daily
                target.
              </Text>
              {goalNote ? (
                <Text className="mt-2 text-caption font-semibold text-success-ink">
                  {goalNote}
                </Text>
              ) : null}
              <View className="mt-3">
                <Button
                  label="Adjust my goal"
                  variant="secondary"
                  fullWidth
                  onPress={handleAdjustGoal}
                />
              </View>
            </Card>
          ) : null}

          {/* AI healthy swaps (premium) */}
          {premium ? (
            <Card>
              <Text className="text-bodyLg font-bold text-content">
                Healthy swaps
              </Text>
              <Text className="mt-0.5 text-caption text-content-secondary">
                AI-suggested alternatives based on your week.
              </Text>

              {swapsError ? (
                <Text className="mt-2 text-caption text-danger-ink">
                  {swapsError}
                </Text>
              ) : null}

              {swaps && swaps.length > 0 ? (
                <View className="mt-3 gap-3">
                  {swaps.map((s, i) => (
                    <View
                      key={i}
                      className="rounded-card bg-surface-subtle p-3"
                    >
                      <Text className="text-body font-semibold text-content">
                        {s.food} → {s.alternative}
                      </Text>
                      <Text className="mt-0.5 text-caption text-content-secondary">
                        {s.reason}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View className="mt-3 flex-row items-center gap-3">
                <View className="flex-1">
                  <Button
                    label={swaps ? "Refresh swaps" : "Suggest healthy swaps"}
                    fullWidth
                    loading={swapsLoading}
                    onPress={handleSuggest}
                  />
                </View>
                {swapsLoading ? <ActivityIndicator /> : null}
              </View>
            </Card>
          ) : (
            <LockBanner
              title="Health insights are a member feature"
              description={UPGRADE_PROMPT}
              onPress={onUpsell}
            />
          )}
        </>
      )}
    </View>
  );
}
