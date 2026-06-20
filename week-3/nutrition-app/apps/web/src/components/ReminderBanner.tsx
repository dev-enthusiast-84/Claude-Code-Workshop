"use client";

import { useMemo, useState } from "react";
import {
  dueInAppReminders,
  type MealCategory,
  type ReminderSettings,
} from "@calorie/core";
import { Button, CloseIcon } from "@/components/ui";

/**
 * In-app reminder banner (Phase 1). Given the user's reminder settings and the
 * meal categories already logged today, shows the most-overdue due reminder (if
 * any) as a dismissible banner. Dismissal is per-session (component state).
 */
export default function ReminderBanner({
  settings,
  loggedToday,
  onLogIt,
}: {
  settings: ReminderSettings | null | undefined;
  loggedToday: MealCategory[];
  /** Focus the add panel / switch to the Log view for the reminded meal. */
  onLogIt: (category: MealCategory) => void;
}) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  const due = useMemo(() => {
    if (!settings) return null;
    return dueInAppReminders(settings, {
      now: new Date(),
      loggedToday,
    });
  }, [settings, loggedToday]);

  if (!due || dismissedIds.has(due.id)) return null;

  // Meal reminders carry a matching MealCategory; the "Log it" affordance only
  // makes sense for those (water/recaps have no add panel to focus).
  const mealCategory = (["breakfast", "lunch", "dinner"] as MealCategory[]).find(
    (c) => c === due.kind
  );

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-brand/40 bg-brand/10 px-4 py-3"
    >
      <div className="flex-1 space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{due.title}</p>
        <p className="text-sm text-muted">{due.body}</p>
        {mealCategory && (
          <div className="pt-1.5">
            <Button size="sm" onClick={() => onLogIt(mealCategory)}>
              Log it
            </Button>
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss reminder"
        onClick={() =>
          setDismissedIds((prev) => new Set(prev).add(due.id))
        }
        className="rounded-lg p-1 text-muted hover:bg-surface-hover"
      >
        <CloseIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
