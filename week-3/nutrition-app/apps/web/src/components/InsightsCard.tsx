"use client";

import { memo, useMemo } from "react";
import {
  HISTORY_METRICS,
  buildHistorySeries,
  lastNDays,
  loggingStreaks,
  weeklyInsights,
  type DayMacroTotal,
  type HistoryMetric,
} from "@calorie/core";
import { Card } from "@/components/ui/Card";

const DAYS = 30;

/**
 * A "Streaks & insights" card for the Health view. Shows the current/longest
 * logging streak and a this-week-vs-last-week comparison per metric. Deltas are
 * shown directionally (▲/▼) without implying a change is good or bad, since that
 * judgement differs by metric (and by the user's goal). Mirrors
 * FoodHistoryChart's visual language and design tokens.
 */
function InsightsCard({ series }: { series: DayMacroTotal[] }) {
  // The Health view fetches sparse rows; zero-fill into the same continuous
  // series the core helpers (and the history chart) expect.
  const filled = useMemo(
    () => buildHistorySeries(lastNDays(DAYS), series),
    [series]
  );
  const streak = useMemo(() => loggingStreaks(filled), [filled]);
  const insights = useMemo(() => weeklyInsights(filled), [filled]);

  const unitFor = (metric: HistoryMetric) =>
    HISTORY_METRICS.find((m) => m.key === metric)?.unit ?? "";
  const labelFor = (metric: HistoryMetric) =>
    HISTORY_METRICS.find((m) => m.key === metric)?.label ?? metric;

  return (
    <Card className="space-y-5 p-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">
          Streaks &amp; insights
        </h3>
        <p className="text-2xs text-subtle">Your momentum, week over week</p>
      </div>

      {/* Streak */}
      <div className="rounded-xl border border-border bg-surface-2/50 p-4">
        {streak.current > 0 ? (
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-2xl font-bold tabular-nums text-foreground">
              <span aria-hidden className="mr-1.5">
                🔥
              </span>
              {streak.current}-day streak
            </p>
            <p className="text-2xs uppercase tracking-wide text-subtle">
              Longest:{" "}
              <span className="font-semibold tabular-nums text-muted">
                {streak.longest} day{streak.longest === 1 ? "" : "s"}
              </span>
            </p>
          </div>
        ) : (
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium text-foreground">
              <span aria-hidden className="mr-1.5">
                ✨
              </span>
              Log today to start a streak
            </p>
            {streak.longest > 0 && (
              <p className="text-2xs uppercase tracking-wide text-subtle">
                Longest:{" "}
                <span className="font-semibold tabular-nums text-muted">
                  {streak.longest} day{streak.longest === 1 ? "" : "s"}
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* This week vs last week */}
      <div className="space-y-2">
        <p className="text-2xs uppercase tracking-wide text-subtle">
          This week vs last week
        </p>
        <ul className="space-y-1.5">
          {insights.map((insight) => {
            const unit = unitFor(insight.metric);
            const noLastWeek = insight.deltaPct === null;
            const up = (insight.deltaPct ?? 0) > 0;
            const down = (insight.deltaPct ?? 0) < 0;
            return (
              <li
                key={insight.metric}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-3 py-2"
              >
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {labelFor(insight.metric)}
                  </span>
                  <span className="text-xs tabular-nums text-muted">
                    {insight.thisWeekAvg.toLocaleString()} {unit}/day
                  </span>
                </div>

                {noLastWeek ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/60 px-2 py-0.5 text-2xs font-medium text-subtle">
                    <span aria-hidden>—</span>
                    <span>new</span>
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2/60 px-2 py-0.5 text-2xs font-medium text-muted"
                    aria-label={`${Math.abs(insight.deltaPct as number)} percent ${
                      up ? "higher" : down ? "lower" : "unchanged"
                    } than last week`}
                  >
                    <span aria-hidden>{up ? "▲" : down ? "▼" : "→"}</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {Math.abs(insight.deltaPct as number)}%
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}

export default memo(InsightsCard);
