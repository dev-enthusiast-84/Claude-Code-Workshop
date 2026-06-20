import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { mergeReminderSettings, type ReminderSettings } from "@calorie/core";
import ReminderBanner from "@/components/ReminderBanner";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// Reminders enabled, breakfast at 08:00, quiet hours off so the banner can show.
function enabledSettings(): ReminderSettings {
  return mergeReminderSettings({
    enabled: true,
    breakfast: { enabled: true, hour: 8, minute: 0 },
    quietHours: { enabled: false, startHour: 22, endHour: 7 },
  });
}

/** Freeze "now" at a given local hour so dueInAppReminders is deterministic. */
function freezeAt(hour: number, minute = 0) {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  vi.useFakeTimers();
  vi.setSystemTime(d);
}

describe("ReminderBanner", () => {
  it("shows a due breakfast reminder with a Log it affordance", () => {
    freezeAt(9); // 1h after breakfast, not logged
    const onLogIt = vi.fn();
    render(
      <ReminderBanner
        settings={enabledSettings()}
        loggedToday={[]}
        onLogIt={onLogIt}
      />
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(/Breakfast time/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Log it" }));
    expect(onLogIt).toHaveBeenCalledWith("breakfast");
  });

  it("renders nothing when the meal is already logged today", () => {
    freezeAt(9);
    render(
      <ReminderBanner
        settings={enabledSettings()}
        loggedToday={["breakfast"]}
        onLogIt={vi.fn()}
      />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("renders nothing when reminders are disabled or settings are missing", () => {
    freezeAt(9);
    const { rerender } = render(
      <ReminderBanner settings={null} loggedToday={[]} onLogIt={vi.fn()} />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    rerender(
      <ReminderBanner
        settings={mergeReminderSettings({ enabled: false })}
        loggedToday={[]}
        onLogIt={vi.fn()}
      />
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("can be dismissed for the session", () => {
    freezeAt(9);
    render(
      <ReminderBanner
        settings={enabledSettings()}
        loggedToday={[]}
        onLogIt={vi.fn()}
      />
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss reminder" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
