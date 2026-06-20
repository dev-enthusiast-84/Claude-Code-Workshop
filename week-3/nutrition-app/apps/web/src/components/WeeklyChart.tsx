"use client";

import { memo, useMemo } from "react";
import {
  goalColorToken,
  goalStatus,
  last7Days,
  roundCalories,
  shortLabel,
  type DayTotal,
} from "@calorie/core";
import { Card } from "@/components/ui";

const STATUS_FILL: Record<string, string> = {
  success: "fill-success",
  warning: "fill-warning",
  danger: "fill-danger",
};

/**
 * A small SVG bar chart of the last 7 days' calorie totals. Each bar is colored
 * against the daily goal (success / warning / danger) so a week's trend reads at
 * a glance. Mirrors the day view's history strip.
 */
function WeeklyChart({
  summary,
  goal,
}: {
  summary: DayTotal[];
  goal: number;
}) {
  const data = useMemo(() => {
    const byDate = new Map(summary.map((d) => [d.date, d.calories]));
    return last7Days().map((date) => ({
      date,
      calories: roundCalories(byDate.get(date) ?? 0),
    }));
  }, [summary]);

  const max = useMemo(
    () => Math.max(goal, ...data.map((d) => d.calories), 1),
    [data, goal]
  );

  // Viewport: 7 columns over a 280x120 box, leaving headroom for labels.
  const W = 280;
  const H = 120;
  const PAD = 4;
  const colW = W / data.length;
  const barW = colW * 0.6;
  const goalY = H - (goal / max) * H;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-foreground">Last 7 days</h3>
        <span className="text-2xs tabular-nums text-subtle">goal {goal} kcal</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        className="w-full"
        role="img"
        aria-label="Calories over the last 7 days versus your goal"
      >
        {/* Goal line */}
        <line
          x1={0}
          x2={W}
          y1={goalY}
          y2={goalY}
          className="stroke-border-strong"
          strokeWidth={1}
          strokeDasharray="4 4"
        />
        {data.map((d, i) => {
          const status = goalStatus(d.calories, goal);
          const token = goalColorToken(status);
          const h = d.calories > 0 ? Math.max(2, (d.calories / max) * H) : 0;
          const x = i * colW + (colW - barW) / 2;
          const y = H - h;
          return (
            <g key={d.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={3}
                className={STATUS_FILL[token]}
                data-testid="weekly-bar"
                data-date={d.date}
                data-calories={d.calories}
              >
                <title>{`${shortLabel(d.date)}: ${d.calories} kcal`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={H + 13}
                textAnchor="middle"
                className="fill-subtle text-[9px]"
              >
                {shortLabel(d.date).split(" ")[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </Card>
  );
}

export default memo(WeeklyChart);
