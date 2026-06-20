import { describe, it, expect } from "vitest";
import {
  goalStatus,
  goalProgress,
  caloriesRemaining,
  goalColorToken,
  normalizeGoal,
  DEFAULT_CALORIE_GOAL,
} from "../goals";

describe("goalStatus", () => {
  it("returns under for goal <= 0", () => {
    expect(goalStatus(100, 0)).toBe("under");
    expect(goalStatus(100, -5)).toBe("under");
  });

  it("returns under below 0.85 ratio", () => {
    expect(goalStatus(800, 2000)).toBe("under"); // 0.4
    expect(goalStatus(1699, 2000)).toBe("under"); // 0.8495
  });

  it("returns near at exactly 0.85", () => {
    expect(goalStatus(1700, 2000)).toBe("near"); // 0.85
  });

  it("returns near in 0.85-1.05 range", () => {
    expect(goalStatus(2000, 2000)).toBe("near"); // 1.0
    expect(goalStatus(2100, 2000)).toBe("near"); // 1.05
  });

  it("returns over above 1.05", () => {
    expect(goalStatus(2101, 2000)).toBe("over"); // 1.0505
  });
});

describe("goalProgress", () => {
  it("returns 0 for goal <= 0", () => {
    expect(goalProgress(100, 0)).toBe(0);
  });

  it("clamps to lower bound 0", () => {
    expect(goalProgress(-100, 2000)).toBe(0);
  });

  it("clamps to upper bound 1", () => {
    expect(goalProgress(3000, 2000)).toBe(1);
  });

  it("returns fraction in range", () => {
    expect(goalProgress(1000, 2000)).toBe(0.5);
  });
});

describe("caloriesRemaining", () => {
  it("returns rounded remaining", () => {
    expect(caloriesRemaining(1200.4, 2000)).toBe(800);
  });

  it("returns negative when over budget", () => {
    expect(caloriesRemaining(2500, 2000)).toBe(-500);
  });
});

describe("goalColorToken", () => {
  it("maps under to success", () => {
    expect(goalColorToken("under")).toBe("success");
  });
  it("maps near to warning", () => {
    expect(goalColorToken("near")).toBe("warning");
  });
  it("maps over to danger", () => {
    expect(goalColorToken("over")).toBe("danger");
  });
});

describe("normalizeGoal", () => {
  it("falls back on NaN", () => {
    expect(normalizeGoal("abc")).toBe(DEFAULT_CALORIE_GOAL);
  });

  it("falls back on <= 0", () => {
    expect(normalizeGoal(0)).toBe(DEFAULT_CALORIE_GOAL);
    expect(normalizeGoal(-10)).toBe(DEFAULT_CALORIE_GOAL);
  });

  it("uses custom fallback", () => {
    expect(normalizeGoal(NaN, 1500)).toBe(1500);
  });

  it("clamps to lower bound 500", () => {
    expect(normalizeGoal(100)).toBe(500);
  });

  it("clamps to upper bound 10000", () => {
    expect(normalizeGoal(99999)).toBe(10000);
  });

  it("rounds valid values in range", () => {
    expect(normalizeGoal(1999.6)).toBe(2000);
    expect(normalizeGoal("2200")).toBe(2200);
  });
});
