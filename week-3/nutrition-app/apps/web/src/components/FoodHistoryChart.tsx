"use client";

import { memo, useMemo, useState } from "react";
import {
  HISTORY_METRICS,
  buildHistorySeries,
  historyStats,
  lastNDays,
  metricValue,
  monthDayLabel,
  shortLabel,
  type DayMacroTotal,
  type HistoryMetric,
} from "@calorie/core";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";

// Bar fill per metric, mapped to the macro/brand design tokens.
const METRIC_FILL: Record<HistoryMetric, string> = {
  calories: "bg-brand",
  protein: "bg-protein",
  carbs: "bg-carbs",
  fat: "bg-fat",
};

const DAYS = 30;

/**
 * A polished 30-day food-history trends card. Toggle between calories and each
 * macro; bars are scaled to the metric's max, with a dashed average reference
 * line and avg / days-logged / total stat tiles. Mirrors WeeklyChart's visual
 * language but spans a full month, so axis labels are thinned out.
 */
function FoodHistoryChart({
  series,
  loading = false,
}: {
  series: DayMacroTotal[];
  loading?: boolean;
}) {
  const [metric, setMetric] = useState<HistoryMetric>("calories");

  const data = useMemo(
    () => buildHistorySeries(lastNDays(DAYS), series),
    [series]
  );
  const stats = useMemo(() => historyStats(data, metric), [data, metric]);
  const meta = HISTORY_METRICS.find((m) => m.key === metric)!;
  const max = Math.max(stats.max, 1);
  const avgPct = stats.average > 0 ? (stats.average / max) * 100 : 0;

  if (loading) {
    return (
      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-48 rounded-full" />
        </div>
        <Skeleton className="h-40 w-full" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Last 30 days
          </h3>
          <p className="text-2xs text-subtle">{meta.label} trend</p>
        </div>

        {/* Metric toggle */}
        <div
          role="group"
          aria-label="Choose a metric"
          className="inline-flex rounded-full border border-border bg-surface-2/60 p-0.5"
        >
          {HISTORY_METRICS.map((m) => {
            const active = m.key === metric;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={active}
                onClick={() => setMetric(m.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-brand text-white shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {stats.daysLogged === 0 ? (
        <EmptyState
          title="No history yet"
          description="Log some food to see trends across the last 30 days."
        />
      ) : (
        <>
          {/* Bars */}
          <div
            role="img"
            aria-label={`${meta.label} per day over the last 30 days. Average ${stats.average} ${meta.unit} across ${stats.daysLogged} logged days.`}
            className="relative h-40"
          >
            {/* Dashed average reference line */}
            {stats.average > 0 && (
              <div
                className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                style={{ bottom: `${avgPct}%` }}
              >
                <div className="h-px w-full border-t border-dashed border-border-strong" />
                <span className="ml-1 shrink-0 rounded bg-surface px-1 text-[9px] tabular-nums text-subtle">
                  avg {stats.average}
                </span>
              </div>
            )}

            <div className="flex h-full items-end gap-px">
              {data.map((d) => {
                const value = Math.round(metricValue(d, metric));
                const pct = value > 0 ? Math.max(2, (value / max) * 100) : 0;
                return (
                  <div
                    key={d.date}
                    className="group relative flex h-full flex-1 flex-col justify-end"
                  >
                    <div
                      className={`w-full rounded-t-sm ${METRIC_FILL[metric]} ${
                        value > 0 ? "" : "opacity-0"
                      }`}
                      style={{ height: `${pct}%` }}
                      data-testid="history-bar"
                      data-date={d.date}
                      data-value={value}
                    />
                    {/* Tooltip */}
                    <span className="pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] tabular-nums text-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                      {monthDayLabel(d.date)}: {value} {meta.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Thinned x-axis: every ~5th day */}
          <div className="flex gap-px">
            {data.map((d, i) => (
              <span
                key={d.date}
                className="flex-1 text-center text-[9px] tabular-nums text-subtle"
              >
                {i % 5 === 0 || i === data.length - 1
                  ? shortLabel(d.date).split(" ")[1]
                  : ""}
              </span>
            ))}
          </div>

          {/* Stat tiles */}
          <div className="grid grid-cols-3 gap-3">
            <StatTile
              label={`Avg / day`}
              value={stats.average}
              unit={meta.unit}
            />
            <StatTile label="Days logged" value={stats.daysLogged} unit="d" />
            <StatTile label="Total" value={stats.total} unit={meta.unit} />
          </div>
        </>
      )}
    </Card>
  );
}

function StatTile({
  label,
  value,
  unit,
}: {
  label: string;
  value: number;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/50 p-3">
      <p className="text-2xs uppercase tracking-wide text-subtle">{label}</p>
      <p className="font-display text-xl font-bold tabular-nums text-foreground">
        {value.toLocaleString()}
        <span className="ml-1 text-2xs font-normal text-subtle">{unit}</span>
      </p>
    </div>
  );
}

export default memo(FoodHistoryChart);
