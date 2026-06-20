"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  canUse,
  lastNDays,
  recommendGoalFromProfile,
  today,
  type DayMacroTotal,
  type HealthProfile,
  type HealthySwap,
} from "@calorie/core";
import {
  getHealthProfile,
  getHealthyAlternatives,
  webStorage,
} from "@/lib/webStorage";
import { useAuth } from "@/components/auth/AuthProvider";
import FoodHistoryChart from "@/components/FoodHistoryChart";
import InsightsCard from "@/components/InsightsCard";
import MacroBar from "@/components/MacroBar";
import {
  Button,
  Card,
  EmptyState,
  LeafIcon,
  SparklesIcon,
  useToast,
} from "@/components/ui";

// A small set of tasteful Unsplash food photos for top-food thumbnails. We hash
// the food name to one of these so the same food always gets the same picture.
const FOOD_PHOTOS = [
  "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=160&q=60",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=160&q=60",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=160&q=60",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=160&q=60",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=160&q=60",
];

function photoFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return FOOD_PHOTOS[h % FOOD_PHOTOS.length];
}

/**
 * The weekly Health view: averages, macro split, insights, and top foods, with
 * premium actions to suggest AI swaps and adjust the calorie goal from the
 * week's profile. Guests see the profile but the swaps action is locked.
 */
export default function HealthView() {
  const { user, refresh } = useAuth();
  const { notify } = useToast();
  const canSuggest = canUse(user, "calorie-goal");

  const [profile, setProfile] = useState<HealthProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<DayMacroTotal[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [swaps, setSwaps] = useState<HealthySwap[] | null>(null);
  const [swapsLoading, setSwapsLoading] = useState(false);
  const [swapsError, setSwapsError] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const p = await getHealthProfile();
        if (!cancelled) setProfile(p);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load your profile.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHistoryLoading(true);
      try {
        const days = lastNDays(30);
        const rows = (await webStorage.getMacroSummary?.(days[0], today())) ?? [];
        if (!cancelled) setHistory(rows);
      } catch {
        if (!cancelled) setHistory([]);
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSuggest = useCallback(async () => {
    if (!profile) return;
    setSwapsLoading(true);
    setSwapsError(null);
    try {
      setSwaps(await getHealthyAlternatives(profile));
    } catch (e) {
      setSwapsError(e instanceof Error ? e.message : "Couldn't get suggestions.");
    } finally {
      setSwapsLoading(false);
    }
  }, [profile]);

  const handleAdjustGoal = useCallback(async () => {
    if (!profile) return;
    setAdjusting(true);
    try {
      const next = recommendGoalFromProfile(
        profile,
        user?.dailyCalorieGoal ?? 2000,
        user?.heightCm,
        user?.weightKg
      );
      await webStorage.updateProfile?.({ dailyCalorieGoal: next });
      await refresh();
      notify(`Goal adjusted to ${next} kcal/day`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Couldn't adjust your goal.", "error");
    } finally {
      setAdjusting(false);
    }
  }, [profile, user, refresh, notify]);

  if (loading) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted">Loading your weekly profile…</p>
      </Card>
    );
  }

  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger-fg"
      >
        {error}
      </p>
    );
  }

  if (!profile) return null;

  const macros = {
    calories: profile.avgCalories,
    protein: profile.avgProtein,
    carbs: profile.avgCarbs,
    fat: profile.avgFat,
    fiber: 0,
    sugar: 0,
    sodium: 0,
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Your week
        </h1>
        <p className="text-sm text-muted">
          {profile.daysLogged > 0
            ? `Based on ${profile.daysLogged} logged day${profile.daysLogged === 1 ? "" : "s"}`
            : "Log some meals to build your profile"}
        </p>
      </header>

      {/* Averages + macro split */}
      <Card className="space-y-4 p-5">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-2xs uppercase tracking-wide text-subtle">
              Avg daily calories
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-foreground">
              {profile.avgCalories}
              <span className="ml-1 text-sm font-normal text-subtle">kcal</span>
            </p>
          </div>
          <span
            className={`text-sm font-semibold tabular-nums ${
              profile.goalDelta > 0 ? "text-danger-fg" : "text-success-fg"
            }`}
          >
            {profile.goalDelta > 0 ? "+" : ""}
            {profile.goalDelta} vs goal
          </span>
        </div>
        <MacroBar totals={macros} />
      </Card>

      {/* 30-day food-history trends */}
      <FoodHistoryChart series={history} loading={historyLoading} />

      {/* Streaks + week-over-week insights (reuses the history series) */}
      {!historyLoading && <InsightsCard series={history} />}

      {/* Insights */}
      {profile.insights.length > 0 && (
        <Card className="space-y-2 p-5">
          <h3 className="text-sm font-semibold text-foreground">Insights</h3>
          <ul className="space-y-1.5">
            {profile.insights.map((insight, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted">
                <LeafIcon className="mt-0.5 h-4 w-4 shrink-0 text-success-fg" />
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Top foods */}
      {profile.topFoods.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Most-logged foods
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {profile.topFoods.map((food) => (
              <Card
                key={food.name}
                className="flex items-center gap-3 overflow-hidden p-3"
              >
                <Image
                  src={photoFor(food.name)}
                  alt={`Photo of ${food.name}`}
                  width={56}
                  height={56}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  unoptimized
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {food.name}
                  </p>
                  <p className="text-2xs text-subtle">
                    {food.count}× · {food.calories} kcal
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Actions */}
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => void handleSuggest()}
            disabled={!canSuggest || swapsLoading || profile.daysLogged === 0}
            loading={swapsLoading}
          >
            <SparklesIcon className="h-4 w-4" />
            Suggest healthy swaps
          </Button>
          <Button
            variant="secondary"
            onClick={() => void handleAdjustGoal()}
            disabled={adjusting || profile.daysLogged === 0}
            loading={adjusting}
          >
            Adjust my goal
          </Button>
        </div>

        {!canSuggest && (
          <p className="text-xs text-muted">
            Create a free account to unlock AI-powered healthy swaps.
          </p>
        )}

        {swapsError && (
          <p role="alert" className="text-xs text-danger-fg">
            {swapsError}
          </p>
        )}

        {swaps && swaps.length === 0 && !swapsLoading && (
          <EmptyState
            title="No swaps to suggest"
            description="Your week looks balanced — keep it up!"
          />
        )}

        {swaps && swaps.length > 0 && (
          <ul className="space-y-3">
            {swaps.map((swap, i) => (
              <li
                key={i}
                className="rounded-xl border border-border bg-canvas p-3"
              >
                <p className="text-sm font-semibold text-foreground">
                  <span className="text-muted line-through">{swap.food}</span>
                  <span className="mx-2 text-subtle">→</span>
                  <span className="text-success-fg">{swap.alternative}</span>
                </p>
                <p className="mt-1 text-xs text-muted">{swap.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
