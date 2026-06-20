import { useCallback, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  DEFAULT_REMINDER_SETTINGS,
  mergeReminderSettings,
  type ReminderSettings,
} from "@calorie/core";
import { nativeStorage } from "@/lib/nativeStorage";
import { useAuth } from "@/lib/AuthContext";
import {
  requestReminderPermissions,
  syncReminders,
} from "@/lib/notifications";
import { Button, Card, SectionHeader } from "@/components/ui";
import { useThemeColors } from "@/theme";

/** Two-digit clock label, e.g. 8:05. */
function fmtTime(hour: number, minute: number): string {
  return `${hour}:${String(minute).padStart(2, "0")}`;
}

function clampHour(h: number): number {
  return ((h % 24) + 24) % 24;
}
function clampMinute(m: number): number {
  return ((m % 60) + 60) % 60;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** A labelled left/right stepper used for hours and minutes. */
function Stepper({
  label,
  value,
  onDec,
  onInc,
  disabled,
}: {
  label: string;
  value: string;
  onDec: () => void;
  onInc: () => void;
  disabled?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between py-1.5">
      <Text className="text-body text-content">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Button
          label="−"
          variant="secondary"
          size="sm"
          disabled={disabled}
          accessibilityLabel={`Decrease ${label}`}
          onPress={onDec}
        />
        <Text className="min-w-[56px] text-center text-body font-semibold text-content">
          {value}
        </Text>
        <Button
          label="+"
          variant="secondary"
          size="sm"
          disabled={disabled}
          accessibilityLabel={`Increase ${label}`}
          onPress={onInc}
        />
      </View>
    </View>
  );
}

/** A row with a title and a master Switch. */
function ToggleRow({
  title,
  value,
  onValueChange,
  trackOn,
  thumb,
}: {
  title: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  trackOn: string;
  thumb: string;
}) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="text-body font-medium text-content">{title}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: trackOn, false: "#9CA3AF" }}
        thumbColor={thumb}
        accessibilityLabel={`Toggle ${title}`}
      />
    </View>
  );
}

export default function RemindersScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { user, refreshUser } = useAuth();

  const [settings, setSettings] = useState<ReminderSettings>(() =>
    mergeReminderSettings(user?.reminderSettings ?? DEFAULT_REMINDER_SETTINGS)
  );
  const [saving, setSaving] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  /** Persist a settings patch, refresh the user, and re-sync local schedules. */
  const commit = useCallback(
    async (patch: Partial<ReminderSettings>) => {
      const next = mergeReminderSettings({ ...settings, ...patch });
      setSettings(next);
      setSaving(true);
      try {
        await nativeStorage.updateProfile!({ reminderSettings: next });
        await refreshUser();
        await syncReminders(next);
      } finally {
        setSaving(false);
      }
    },
    [settings, refreshUser]
  );

  /** Master switch: enabling primes permissions first. */
  const handleToggleEnabled = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        const granted = await requestReminderPermissions();
        setPermissionDenied(!granted);
        if (!granted) return; // don't enable if the user said no
      } else {
        setPermissionDenied(false);
      }
      await commit({ enabled });
    },
    [commit]
  );

  const enabled = settings.enabled;
  const trackOn = colors.brand;
  const thumb = "#FFFFFF";

  // --- Per-meal time editing helpers ---
  const meals = [
    { key: "breakfast", label: "Breakfast" },
    { key: "lunch", label: "Lunch" },
    { key: "dinner", label: "Dinner" },
  ] as const;

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen
        options={{ title: "Reminders", headerBackTitle: "Back" }}
      />
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-4 px-gutter pt-4">
          {/* Master toggle */}
          <Card>
            <ToggleRow
              title="Reminders"
              value={enabled}
              onValueChange={(v) => void handleToggleEnabled(v)}
              trackOn={trackOn}
              thumb={thumb}
            />
            <Text className="mt-1 text-caption text-content-muted">
              Get local nudges to log meals, water, and review your day.
            </Text>
            {permissionDenied ? (
              <Text className="mt-2 text-caption text-danger-ink">
                Notifications are turned off for this app. Enable them in your
                device Settings to receive reminders.
              </Text>
            ) : null}
          </Card>

          {enabled ? (
            <>
              {/* Meals */}
              <View>
                <SectionHeader title="Meals" />
                <Card className="mt-3 gap-1">
                  {meals.map((m) => {
                    const pref = settings[m.key];
                    return (
                      <View key={m.key} className="border-b border-line-subtle pb-2 last:border-b-0">
                        <ToggleRow
                          title={m.label}
                          value={pref.enabled}
                          onValueChange={(v) =>
                            void commit({ [m.key]: { ...pref, enabled: v } })
                          }
                          trackOn={trackOn}
                          thumb={thumb}
                        />
                        {pref.enabled ? (
                          <>
                            <Stepper
                              label="Hour"
                              value={String(pref.hour)}
                              disabled={saving}
                              onDec={() =>
                                void commit({
                                  [m.key]: { ...pref, hour: clampHour(pref.hour - 1) },
                                })
                              }
                              onInc={() =>
                                void commit({
                                  [m.key]: { ...pref, hour: clampHour(pref.hour + 1) },
                                })
                              }
                            />
                            <Stepper
                              label="Minute"
                              value={String(pref.minute).padStart(2, "0")}
                              disabled={saving}
                              onDec={() =>
                                void commit({
                                  [m.key]: { ...pref, minute: clampMinute(pref.minute - 5) },
                                })
                              }
                              onInc={() =>
                                void commit({
                                  [m.key]: { ...pref, minute: clampMinute(pref.minute + 5) },
                                })
                              }
                            />
                          </>
                        ) : null}
                      </View>
                    );
                  })}
                </Card>
              </View>

              {/* Water */}
              <View>
                <SectionHeader title="Water" />
                <Card className="mt-3 gap-1">
                  <ToggleRow
                    title="Hydration reminders"
                    value={settings.water.enabled}
                    onValueChange={(v) =>
                      void commit({ water: { ...settings.water, enabled: v } })
                    }
                    trackOn={trackOn}
                    thumb={thumb}
                  />
                  {settings.water.enabled ? (
                    <>
                      <Stepper
                        label="Start hour"
                        value={String(settings.water.startHour)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            water: { ...settings.water, startHour: clampHour(settings.water.startHour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            water: { ...settings.water, startHour: clampHour(settings.water.startHour + 1) },
                          })
                        }
                      />
                      <Stepper
                        label="End hour"
                        value={String(settings.water.endHour)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            water: { ...settings.water, endHour: clampHour(settings.water.endHour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            water: { ...settings.water, endHour: clampHour(settings.water.endHour + 1) },
                          })
                        }
                      />
                      <Stepper
                        label="Every (hours)"
                        value={String(settings.water.everyHours)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            water: { ...settings.water, everyHours: Math.max(1, settings.water.everyHours - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            water: { ...settings.water, everyHours: Math.min(12, settings.water.everyHours + 1) },
                          })
                        }
                      />
                    </>
                  ) : null}
                </Card>
              </View>

              {/* Daily recap */}
              <View>
                <SectionHeader title="Daily recap" />
                <Card className="mt-3 gap-1">
                  <ToggleRow
                    title="Daily recap"
                    value={settings.dailyRecap.enabled}
                    onValueChange={(v) =>
                      void commit({ dailyRecap: { ...settings.dailyRecap, enabled: v } })
                    }
                    trackOn={trackOn}
                    thumb={thumb}
                  />
                  {settings.dailyRecap.enabled ? (
                    <>
                      <Stepper
                        label="Hour"
                        value={String(settings.dailyRecap.hour)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            dailyRecap: { ...settings.dailyRecap, hour: clampHour(settings.dailyRecap.hour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            dailyRecap: { ...settings.dailyRecap, hour: clampHour(settings.dailyRecap.hour + 1) },
                          })
                        }
                      />
                      <Stepper
                        label="Minute"
                        value={String(settings.dailyRecap.minute).padStart(2, "0")}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            dailyRecap: { ...settings.dailyRecap, minute: clampMinute(settings.dailyRecap.minute - 5) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            dailyRecap: { ...settings.dailyRecap, minute: clampMinute(settings.dailyRecap.minute + 5) },
                          })
                        }
                      />
                    </>
                  ) : null}
                </Card>
              </View>

              {/* Weekly summary */}
              <View>
                <SectionHeader title="Weekly summary" />
                <Card className="mt-3 gap-1">
                  <ToggleRow
                    title="Weekly summary"
                    value={settings.weeklySummary.enabled}
                    onValueChange={(v) =>
                      void commit({ weeklySummary: { ...settings.weeklySummary, enabled: v } })
                    }
                    trackOn={trackOn}
                    thumb={thumb}
                  />
                  {settings.weeklySummary.enabled ? (
                    <>
                      <Text className="mb-1 mt-2 text-caption font-semibold text-content-secondary">
                        Day
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        {WEEKDAYS.map((d, idx) => {
                          const active = settings.weeklySummary.weekday === idx;
                          return (
                            <View key={d} className="min-w-[60px]">
                              <Button
                                label={d}
                                size="sm"
                                variant={active ? "primary" : "secondary"}
                                disabled={saving}
                                onPress={() =>
                                  void commit({
                                    weeklySummary: { ...settings.weeklySummary, weekday: idx },
                                  })
                                }
                              />
                            </View>
                          );
                        })}
                      </View>
                      <Stepper
                        label="Hour"
                        value={String(settings.weeklySummary.hour)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            weeklySummary: { ...settings.weeklySummary, hour: clampHour(settings.weeklySummary.hour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            weeklySummary: { ...settings.weeklySummary, hour: clampHour(settings.weeklySummary.hour + 1) },
                          })
                        }
                      />
                      <Stepper
                        label="Minute"
                        value={String(settings.weeklySummary.minute).padStart(2, "0")}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            weeklySummary: { ...settings.weeklySummary, minute: clampMinute(settings.weeklySummary.minute - 5) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            weeklySummary: { ...settings.weeklySummary, minute: clampMinute(settings.weeklySummary.minute + 5) },
                          })
                        }
                      />
                    </>
                  ) : null}
                </Card>
              </View>

              {/* Quiet hours */}
              <View>
                <SectionHeader
                  title="Quiet hours"
                  subtitle="Reminders inside this window are skipped"
                />
                <Card className="mt-3 gap-1">
                  <ToggleRow
                    title="Quiet hours"
                    value={settings.quietHours.enabled}
                    onValueChange={(v) =>
                      void commit({ quietHours: { ...settings.quietHours, enabled: v } })
                    }
                    trackOn={trackOn}
                    thumb={thumb}
                  />
                  {settings.quietHours.enabled ? (
                    <>
                      <Stepper
                        label="From"
                        value={fmtTime(settings.quietHours.startHour, 0)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            quietHours: { ...settings.quietHours, startHour: clampHour(settings.quietHours.startHour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            quietHours: { ...settings.quietHours, startHour: clampHour(settings.quietHours.startHour + 1) },
                          })
                        }
                      />
                      <Stepper
                        label="To"
                        value={fmtTime(settings.quietHours.endHour, 0)}
                        disabled={saving}
                        onDec={() =>
                          void commit({
                            quietHours: { ...settings.quietHours, endHour: clampHour(settings.quietHours.endHour - 1) },
                          })
                        }
                        onInc={() =>
                          void commit({
                            quietHours: { ...settings.quietHours, endHour: clampHour(settings.quietHours.endHour + 1) },
                          })
                        }
                      />
                    </>
                  ) : null}
                </Card>
              </View>
            </>
          ) : (
            <Text className="px-1 text-caption text-content-muted">
              Turn on reminders to choose meal, water, and summary times.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
