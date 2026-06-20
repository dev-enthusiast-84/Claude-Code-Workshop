"use client";

import { useState } from "react";
import {
  BMI_CATEGORY_LABELS,
  bmiCategory,
  canUse,
  cmToIn,
  computeBMI,
  defaultMacroTargets,
  hasCustomMacroTargets,
  inToCm,
  kgToLb,
  lbToKg,
  MEAL_CATEGORIES,
  mergeReminderSettings,
  recommendedCalorieGoal,
  resolveMacroTargets,
  type EnergyUnit,
  type MealCategory,
  type ReminderSettings,
  type UnitSystem,
} from "@calorie/core";
import { Button, Card } from "@/components/ui";
import { useAuth } from "@/components/auth/AuthProvider";
import { useTheme, type ThemePreference } from "@/components/ThemeProvider";
import { webStorage } from "@/lib/webStorage";

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: string }[] = [
  { id: "light", label: "Light", icon: "☀️" },
  { id: "dark", label: "Dark", icon: "🌙" },
  { id: "system", label: "System", icon: "🖥️" },
];

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * User profile + settings: account info, metric/imperial unit preference, and a
 * BMI calculator that can set the daily calorie goal. Premium-gated for guests.
 */
export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { user, refresh } = useAuth();
  const { preference: themePref, setPreference: setThemePref } = useTheme();
  const system: UnitSystem = user?.unitSystem ?? "metric";
  const energyUnit: EnergyUnit = user?.energyUnit ?? "kcal";
  const premium = canUse(user, "calorie-goal");

  // BMI inputs displayed in the user's unit system.
  const [height, setHeight] = useState(
    user?.heightCm ? (system === "imperial" ? round1(cmToIn(user.heightCm)) : user.heightCm) : ""
  );
  const [weight, setWeight] = useState(
    user?.weightKg ? (system === "imperial" ? round1(kgToLb(user.weightKg)) : user.weightKg) : ""
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Macro targets (grams). Empty input = "use the default for my calorie goal".
  const resolvedTargets = resolveMacroTargets(user);
  const usingCustomTargets = hasCustomMacroTargets(user);
  const [protein, setProtein] = useState<number | "">(user?.proteinTargetG ?? "");
  const [carbs, setCarbs] = useState<number | "">(user?.carbsTargetG ?? "");
  const [fat, setFat] = useState<number | "">(user?.fatTargetG ?? "");

  // Default meal category to preselect when adding food.
  const defaultMeal = user?.defaultMealCategory ?? null;

  // Reminders (Phase 1): in-app banners + on-demand email digests. Edits merge
  // onto the current settings and persist via the profile patch.
  const reminders = mergeReminderSettings(user?.reminderSettings);
  const [testMsg, setTestMsg] = useState<string | null>(null);

  async function saveReminders(patch: Partial<ReminderSettings>) {
    const next = mergeReminderSettings({ ...reminders, ...patch });
    setBusy(true);
    try {
      await webStorage.updateProfile?.({ reminderSettings: next });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendTestDigest(type: "daily" | "weekly") {
    setBusy(true);
    setTestMsg(null);
    try {
      const res = await fetch("/api/reminders/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      setTestMsg(
        res.ok
          ? `Sent a test ${type} digest to ${user?.email}.`
          : "Couldn't send the test digest. Please try again."
      );
    } catch {
      setTestMsg("Couldn't send the test digest. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMacroTargets() {
    setBusy(true);
    setMsg(null);
    try {
      await webStorage.updateProfile?.({
        proteinTargetG: protein === "" ? 0 : Number(protein),
        carbsTargetG: carbs === "" ? 0 : Number(carbs),
        fatTargetG: fat === "" ? 0 : Number(fat),
      });
      await refresh();
      setMsg("Macro targets saved.");
    } finally {
      setBusy(false);
    }
  }

  async function resetMacroTargets() {
    setBusy(true);
    setMsg(null);
    try {
      await webStorage.updateProfile?.({
        proteinTargetG: 0,
        carbsTargetG: 0,
        fatTargetG: 0,
      });
      await refresh();
      setProtein("");
      setCarbs("");
      setFat("");
      setMsg("Reverted to default macro targets.");
    } finally {
      setBusy(false);
    }
  }

  async function setDefaultMeal(next: MealCategory) {
    if (next === defaultMeal) return;
    setBusy(true);
    try {
      await webStorage.updateProfile?.({ defaultMealCategory: next });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const heightCm = height === "" ? 0 : system === "imperial" ? inToCm(Number(height)) : Number(height);
  const weightKg = weight === "" ? 0 : system === "imperial" ? lbToKg(Number(weight)) : Number(weight);
  const bmi = computeBMI(heightCm, weightKg);
  const cat = bmi > 0 ? bmiCategory(bmi) : null;

  async function setSystem(next: UnitSystem) {
    if (next === system) return;
    setBusy(true);
    try {
      await webStorage.updateProfile?.({ unitSystem: next });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function setEnergyUnit(next: EnergyUnit) {
    if (next === energyUnit) return;
    setBusy(true);
    try {
      await webStorage.updateProfile?.({ energyUnit: next });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function applyGoalFromBmi() {
    if (!(heightCm > 0 && weightKg > 0)) return;
    setBusy(true);
    setMsg(null);
    try {
      const goal = recommendedCalorieGoal(heightCm, weightKg);
      await webStorage.updateProfile?.({ heightCm, weightKg, dailyCalorieGoal: goal });
      await refresh();
      setMsg(`Goal set to ${goal} kcal/day from your BMI.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-md space-y-5 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-foreground">Profile &amp; settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg px-2 py-1 text-muted hover:bg-surface-hover"
          >
            ✕
          </button>
        </div>

        {/* Account */}
        <section className="space-y-1">
          <p className="text-sm font-semibold text-foreground">{user?.name || user?.email}</p>
          <p className="text-xs text-muted">{user?.email}</p>
          <p className="text-xs capitalize text-subtle">{user?.provider} account</p>
        </section>

        {/* Units */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Units</p>
          <div className="flex gap-2" role="group" aria-label="Unit system">
            {(["metric", "imperial"] as UnitSystem[]).map((u) => (
              <Button
                key={u}
                size="sm"
                variant={system === u ? "primary" : "secondary"}
                disabled={busy}
                aria-pressed={system === u}
                onClick={() => void setSystem(u)}
              >
                {u === "metric" ? "Metric (g, kg, cm)" : "Imperial (oz, lb, in)"}
              </Button>
            ))}
          </div>
        </section>

        {/* Energy unit */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Energy</p>
          <p className="text-xs text-muted">
            How calories are displayed across the app.
          </p>
          <div className="flex gap-2" role="group" aria-label="Energy unit">
            {(["kcal", "kJ"] as EnergyUnit[]).map((u) => (
              <Button
                key={u}
                size="sm"
                fullWidth
                variant={energyUnit === u ? "primary" : "secondary"}
                disabled={busy}
                aria-pressed={energyUnit === u}
                onClick={() => void setEnergyUnit(u)}
              >
                {u === "kcal" ? "Calories (kcal)" : "Kilojoules (kJ)"}
              </Button>
            ))}
          </div>
        </section>

        {/* Theme */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Theme</p>
          <div className="flex gap-2" role="group" aria-label="Theme">
            {THEME_OPTIONS.map((t) => (
              <Button
                key={t.id}
                size="sm"
                fullWidth
                variant={themePref === t.id ? "primary" : "secondary"}
                aria-pressed={themePref === t.id}
                onClick={() => setThemePref(t.id)}
              >
                <span aria-hidden="true">{t.icon}</span> {t.label}
              </Button>
            ))}
          </div>
        </section>

        {/* Default meal */}
        <section className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Default meal</p>
          <p className="text-xs text-muted">
            The meal selected first when you add food.
          </p>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="Default meal category"
          >
            {MEAL_CATEGORIES.map((m) => (
              <Button
                key={m.id}
                size="sm"
                variant={defaultMeal === m.id ? "primary" : "secondary"}
                disabled={busy}
                aria-pressed={defaultMeal === m.id}
                onClick={() => void setDefaultMeal(m.id)}
              >
                <span aria-hidden="true">{m.emoji}</span> {m.label}
              </Button>
            ))}
          </div>
          {!defaultMeal && (
            <p className="text-xs text-subtle">
              Using a smart guess based on the time of day.
            </p>
          )}
        </section>

        {/* Macro targets */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">Macro targets</p>
            {!premium && (
              <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold text-brand-fg">
                Members only
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Daily protein / carbs / fat goals in grams.{" "}
            {usingCustomTargets ? "Custom." : "Defaults from your calorie goal."}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["Protein", protein, setProtein, resolvedTargets.protein],
                ["Carbs", carbs, setCarbs, resolvedTargets.carbs],
                ["Fat", fat, setFat, resolvedTargets.fat],
              ] as const
            ).map(([label, value, setValue, placeholder]) => (
              <label key={label} className="text-xs text-muted">
                {label} (g)
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={value}
                  disabled={!premium || busy}
                  placeholder={String(placeholder)}
                  onChange={(e) =>
                    setValue(e.target.value === "" ? "" : Number(e.target.value))
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1.5 text-sm tabular-nums text-foreground placeholder:text-subtle disabled:opacity-50"
                  aria-label={`${label} target in grams`}
                />
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              fullWidth
              disabled={!premium || busy}
              onClick={() => void saveMacroTargets()}
            >
              Save targets
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!premium || busy || !usingCustomTargets}
              onClick={() => void resetMacroTargets()}
            >
              Use defaults
            </Button>
          </div>
        </section>

        {/* Reminders */}
        <section className="space-y-3" aria-label="Reminders">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">Reminders</p>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={reminders.enabled}
                disabled={busy}
                onChange={(e) => void saveReminders({ enabled: e.target.checked })}
                aria-label="Enable reminders"
              />
              Enabled
            </label>
          </div>
          <p className="text-xs text-muted">
            Show in-app nudges to log meals and stay hydrated.
          </p>

          {reminders.enabled && (
            <div className="space-y-4">
              {/* Per-meal reminders */}
              {(
                [
                  ["Breakfast", "breakfast"],
                  ["Lunch", "lunch"],
                  ["Dinner", "dinner"],
                ] as const
              ).map(([label, key]) => {
                const pref = reminders[key];
                return (
                  <div key={key} className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={pref.enabled}
                        disabled={busy}
                        onChange={(e) =>
                          void saveReminders({
                            [key]: { ...pref, enabled: e.target.checked },
                          } as Partial<ReminderSettings>)
                        }
                        aria-label={`${label} reminder`}
                      />
                      {label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={pref.hour}
                        disabled={busy || !pref.enabled}
                        onChange={(e) =>
                          void saveReminders({
                            [key]: { ...pref, hour: Number(e.target.value) },
                          } as Partial<ReminderSettings>)
                        }
                        aria-label={`${label} hour`}
                        className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                      />
                      <span className="text-muted">:</span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={pref.minute}
                        disabled={busy || !pref.enabled}
                        onChange={(e) =>
                          void saveReminders({
                            [key]: { ...pref, minute: Number(e.target.value) },
                          } as Partial<ReminderSettings>)
                        }
                        aria-label={`${label} minute`}
                        className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                      />
                    </div>
                  </div>
                );
              })}

              {/* Water */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={reminders.water.enabled}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        water: { ...reminders.water, enabled: e.target.checked },
                      })
                    }
                    aria-label="Water reminder"
                  />
                  Water
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] text-muted">
                    Start hour
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={reminders.water.startHour}
                      disabled={busy || !reminders.water.enabled}
                      onChange={(e) =>
                        void saveReminders({
                          water: { ...reminders.water, startHour: Number(e.target.value) },
                        })
                      }
                      aria-label="Water start hour"
                      className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                    />
                  </label>
                  <label className="text-[11px] text-muted">
                    End hour
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={reminders.water.endHour}
                      disabled={busy || !reminders.water.enabled}
                      onChange={(e) =>
                        void saveReminders({
                          water: { ...reminders.water, endHour: Number(e.target.value) },
                        })
                      }
                      aria-label="Water end hour"
                      className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                    />
                  </label>
                  <label className="text-[11px] text-muted">
                    Every (h)
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={reminders.water.everyHours}
                      disabled={busy || !reminders.water.enabled}
                      onChange={(e) =>
                        void saveReminders({
                          water: { ...reminders.water, everyHours: Number(e.target.value) },
                        })
                      }
                      aria-label="Water every N hours"
                      className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                    />
                  </label>
                </div>
              </div>

              {/* Daily recap */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={reminders.dailyRecap.enabled}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        dailyRecap: { ...reminders.dailyRecap, enabled: e.target.checked },
                      })
                    }
                    aria-label="Daily recap reminder"
                  />
                  Daily recap
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={reminders.dailyRecap.hour}
                    disabled={busy || !reminders.dailyRecap.enabled}
                    onChange={(e) =>
                      void saveReminders({
                        dailyRecap: { ...reminders.dailyRecap, hour: Number(e.target.value) },
                      })
                    }
                    aria-label="Daily recap hour"
                    className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                  />
                  <span className="text-muted">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={reminders.dailyRecap.minute}
                    disabled={busy || !reminders.dailyRecap.enabled}
                    onChange={(e) =>
                      void saveReminders({
                        dailyRecap: { ...reminders.dailyRecap, minute: Number(e.target.value) },
                      })
                    }
                    aria-label="Daily recap minute"
                    className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Weekly summary */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={reminders.weeklySummary.enabled}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        weeklySummary: { ...reminders.weeklySummary, enabled: e.target.checked },
                      })
                    }
                    aria-label="Weekly summary reminder"
                  />
                  Weekly summary
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={reminders.weeklySummary.weekday}
                    disabled={busy || !reminders.weeklySummary.enabled}
                    onChange={(e) =>
                      void saveReminders({
                        weeklySummary: {
                          ...reminders.weeklySummary,
                          weekday: Number(e.target.value),
                        },
                      })
                    }
                    aria-label="Weekly summary weekday"
                    className="rounded-lg border border-border bg-canvas px-2 py-1 text-sm text-foreground disabled:opacity-50"
                  >
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                      (d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={reminders.weeklySummary.hour}
                    disabled={busy || !reminders.weeklySummary.enabled}
                    onChange={(e) =>
                      void saveReminders({
                        weeklySummary: {
                          ...reminders.weeklySummary,
                          hour: Number(e.target.value),
                        },
                      })
                    }
                    aria-label="Weekly summary hour"
                    className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                  />
                  <span className="text-muted">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={reminders.weeklySummary.minute}
                    disabled={busy || !reminders.weeklySummary.enabled}
                    onChange={(e) =>
                      void saveReminders({
                        weeklySummary: {
                          ...reminders.weeklySummary,
                          minute: Number(e.target.value),
                        },
                      })
                    }
                    aria-label="Weekly summary minute"
                    className="w-16 rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Quiet hours */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={reminders.quietHours.enabled}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        quietHours: { ...reminders.quietHours, enabled: e.target.checked },
                      })
                    }
                    aria-label="Quiet hours"
                  />
                  Quiet hours
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-muted">
                    Start hour
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={reminders.quietHours.startHour}
                      disabled={busy || !reminders.quietHours.enabled}
                      onChange={(e) =>
                        void saveReminders({
                          quietHours: {
                            ...reminders.quietHours,
                            startHour: Number(e.target.value),
                          },
                        })
                      }
                      aria-label="Quiet hours start"
                      className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                    />
                  </label>
                  <label className="text-[11px] text-muted">
                    End hour
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={reminders.quietHours.endHour}
                      disabled={busy || !reminders.quietHours.enabled}
                      onChange={(e) =>
                        void saveReminders({
                          quietHours: {
                            ...reminders.quietHours,
                            endHour: Number(e.target.value),
                          },
                        })
                      }
                      aria-label="Quiet hours end"
                      className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1 text-sm tabular-nums text-foreground disabled:opacity-50"
                    />
                  </label>
                </div>
              </div>

              {/* Email digests */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-foreground">Email digests</p>
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={reminders.emailDigest.daily}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        emailDigest: { ...reminders.emailDigest, daily: e.target.checked },
                      })
                    }
                    aria-label="Daily email digest"
                  />
                  Daily recap email
                </label>
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={reminders.emailDigest.weekly}
                    disabled={busy}
                    onChange={(e) =>
                      void saveReminders({
                        emailDigest: { ...reminders.emailDigest, weekly: e.target.checked },
                      })
                    }
                    aria-label="Weekly email digest"
                  />
                  Weekly summary email
                </label>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void sendTestDigest("daily")}
                  >
                    Send me a test digest
                  </Button>
                </div>
                {testMsg && <p className="text-xs text-success-fg">{testMsg}</p>}
              </div>
            </div>
          )}
          <p className="text-[11px] text-subtle">
            Scheduled push &amp; email delivery is coming soon (Phase 2).
          </p>
        </section>

        {/* BMI calculator */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">BMI &amp; goal</p>
            {!premium && (
              <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold text-brand-fg">
                Members only
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              Height ({system === "imperial" ? "in" : "cm"})
              <input
                type="number"
                inputMode="decimal"
                value={height}
                disabled={!premium || busy}
                onChange={(e) => setHeight(e.target.value === "" ? "" : Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1.5 text-sm text-foreground disabled:opacity-50"
                aria-label="Height"
              />
            </label>
            <label className="text-xs text-muted">
              Weight ({system === "imperial" ? "lb" : "kg"})
              <input
                type="number"
                inputMode="decimal"
                value={weight}
                disabled={!premium || busy}
                onChange={(e) => setWeight(e.target.value === "" ? "" : Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-border bg-canvas px-2 py-1.5 text-sm text-foreground disabled:opacity-50"
                aria-label="Weight"
              />
            </label>
          </div>
          {cat && (
            <p className="text-sm text-foreground">
              BMI <span className="font-display font-bold tabular-nums">{bmi}</span>{" "}
              <span className="text-muted">— {BMI_CATEGORY_LABELS[cat]}</span>
            </p>
          )}
          <Button
            size="sm"
            fullWidth
            disabled={!premium || busy || !(heightCm > 0 && weightKg > 0)}
            onClick={() => void applyGoalFromBmi()}
          >
            Set my daily goal from BMI
          </Button>
          {msg && <p className="text-xs text-success-fg">{msg}</p>}
          {!premium && (
            <p className="text-xs text-muted">
              Create a free account to calculate your BMI and personalize your goal.
            </p>
          )}
        </section>
      </Card>
    </div>
  );
}
