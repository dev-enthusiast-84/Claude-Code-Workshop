import { describe, it, expect, vi, afterEach } from "vitest";
import {
  toDateKey,
  today,
  last7Days,
  upcomingWeek,
  shortLabel,
  isToday,
} from "../date";

afterEach(() => {
  vi.useRealTimers();
});

describe("toDateKey", () => {
  it("formats a local YYYY-MM-DD with zero-padding", () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toDateKey(new Date(2026, 11, 25))).toBe("2026-12-25");
  });
});

describe("today", () => {
  it("returns the local date key for now", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 10, 30));
    expect(today()).toBe("2026-06-20");
  });
});

describe("last7Days", () => {
  it("returns 7 keys oldest first ending on from-date", () => {
    const result = last7Days(new Date(2026, 5, 20));
    expect(result).toEqual([
      "2026-06-14",
      "2026-06-15",
      "2026-06-16",
      "2026-06-17",
      "2026-06-18",
      "2026-06-19",
      "2026-06-20",
    ]);
  });

  it("defaults to now", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 8));
    const result = last7Days();
    expect(result).toHaveLength(7);
    expect(result[6]).toBe("2026-06-20");
  });
});

describe("upcomingWeek", () => {
  it("returns 7 forward keys starting on from-date", () => {
    const result = upcomingWeek(new Date(2026, 5, 20));
    expect(result).toEqual([
      "2026-06-20",
      "2026-06-21",
      "2026-06-22",
      "2026-06-23",
      "2026-06-24",
      "2026-06-25",
      "2026-06-26",
    ]);
  });

  it("defaults to now", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 8));
    const result = upcomingWeek();
    expect(result).toHaveLength(7);
    expect(result[0]).toBe("2026-06-20");
  });
});

describe("shortLabel", () => {
  it("returns weekday + day-of-month", () => {
    // 2026-06-20 is a Saturday
    expect(shortLabel("2026-06-20")).toBe("Sat 20");
  });
});

describe("isToday", () => {
  it("true when key matches today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 8));
    expect(isToday("2026-06-20")).toBe(true);
  });

  it("false when key differs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 20, 8));
    expect(isToday("2026-06-19")).toBe(false);
  });
});
