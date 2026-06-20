import { describe, expect, it } from "vitest";
import type { HealthProfile, LogEntry, PublicUser } from "@calorie/core";
import { buildDailyDigest, buildWeeklyDigest } from "@/lib/digest";

const baseUser: PublicUser = {
  id: "u1",
  email: "jordan@example.com",
  name: "Jordan",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  createdAt: new Date().toISOString(),
};

function entry(overrides: Partial<LogEntry["food"]>): LogEntry {
  return {
    entryId: `e-${Math.random()}`,
    logDate: "2026-06-20",
    food: {
      id: "f1",
      name: "Oatmeal",
      servingSize: "1 bowl",
      baseGrams: 100,
      calories: 300,
      protein: 10,
      carbs: 50,
      fat: 5,
      isCustom: false,
      ...overrides,
    },
    unit: "serving",
    amount: 1,
    category: "breakfast",
    addedAt: new Date().toISOString(),
  };
}

describe("buildDailyDigest", () => {
  it("summarizes today's calories + macros and reports over/under goal", () => {
    const entries = [entry({}), entry({ name: "Chicken", calories: 1900 })];
    const digest = buildDailyDigest(baseUser, entries);
    expect(digest.subject).toContain("2200 kcal"); // 300 + 1900
    expect(digest.html).toContain("Jordan");
    expect(digest.html).toContain("2200 / 2000 kcal");
    expect(digest.html).toContain("200 kcal over goal");
    expect(digest.html).toContain("2 items logged today.");
  });

  it("reports under goal and handles empty/no-name users", () => {
    const digest = buildDailyDigest(
      { ...baseUser, name: undefined },
      [entry({})] // 300 kcal
    );
    expect(digest.html).toContain("jordan@example.com"); // falls back to email
    expect(digest.html).toContain("1700 kcal under goal");
    expect(digest.html).toContain("1 item logged today.");
  });

  it("reports right on goal when calories match exactly", () => {
    const digest = buildDailyDigest(
      { ...baseUser, dailyCalorieGoal: 300 },
      [entry({})]
    );
    expect(digest.html).toContain("right on goal");
  });

  it("uses custom macro targets when present", () => {
    const digest = buildDailyDigest(
      { ...baseUser, proteinTargetG: 180, carbsTargetG: 120, fatTargetG: 50 },
      [entry({})]
    );
    expect(digest.html).toContain("/ 180 g");
    expect(digest.html).toContain("/ 120 g");
    expect(digest.html).toContain("/ 50 g");
  });
});

describe("buildWeeklyDigest", () => {
  const profile: HealthProfile = {
    daysLogged: 5,
    avgCalories: 2100,
    avgProtein: 120,
    avgCarbs: 200,
    avgFat: 70,
    macroSplit: { protein: 25, carbs: 45, fat: 30 },
    goalDelta: 100,
    insights: ["Calorie intake is close to your goal — nice consistency."],
    topFoods: [{ name: "Oatmeal", count: 5, calories: 1500 }],
  };

  it("renders averages, macro split, insights, and top foods", () => {
    const digest = buildWeeklyDigest(baseUser, profile);
    expect(digest.subject).toContain("2100 kcal/day avg");
    expect(digest.html).toContain("5 logged days");
    expect(digest.html).toContain("2100 kcal/day");
    expect(digest.html).toContain("25% P / 45% C / 30% F");
    expect(digest.html).toContain("nice consistency");
    expect(digest.html).toContain("Oatmeal — 1500 kcal");
  });

  it("handles empty insights/top foods and singular day", () => {
    const digest = buildWeeklyDigest(baseUser, {
      ...profile,
      daysLogged: 1,
      insights: [],
      topFoods: [],
    });
    expect(digest.html).toContain("1 logged day.");
    expect(digest.html).not.toContain("<ul");
    expect(digest.html).not.toContain("Top foods");
  });
});
