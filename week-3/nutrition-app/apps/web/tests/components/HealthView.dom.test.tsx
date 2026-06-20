import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HealthProfile, PublicUser } from "@calorie/core";

// --- Mocks ----------------------------------------------------------------

const refresh = vi.fn().mockResolvedValue(undefined);
const notify = vi.fn();
let currentUser: PublicUser | null = null;

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({ user: currentUser, loading: false, refresh, logout: vi.fn() }),
}));

vi.mock("@/components/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/ui")>();
  return { ...actual, useToast: () => ({ notify }) };
});

// next/image -> a plain img so jsdom renders it.
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...(props as object)} />;
  },
}));

const updateProfile = vi.fn().mockResolvedValue({});
vi.mock("@/lib/webStorage", () => ({
  webStorage: { updateProfile: (...a: unknown[]) => updateProfile(...a) },
  getHealthProfile: (...a: unknown[]) => getHealthProfile(...a),
  getHealthyAlternatives: (...a: unknown[]) => getHealthyAlternatives(...a),
}));

const getHealthProfile = vi.fn();
const getHealthyAlternatives = vi.fn();

import HealthView from "@/components/HealthView";

const PREMIUM: PublicUser = {
  id: "u1",
  email: "a@b.com",
  name: "Ada",
  provider: "email",
  dailyCalorieGoal: 2000,
} as PublicUser;

const GUEST: PublicUser = {
  id: "g1",
  email: "",
  provider: "guest",
  dailyCalorieGoal: 2000,
} as PublicUser;

const profile: HealthProfile = {
  daysLogged: 5,
  avgCalories: 2200,
  avgProtein: 110,
  avgCarbs: 250,
  avgFat: 70,
  macroSplit: { protein: 20, carbs: 50, fat: 30 },
  goalDelta: 200,
  insights: ["Averaging 200 kcal over your goal.", "Protein is on the low side (<20%)."],
  topFoods: [
    { name: "Pizza", count: 3, calories: 855 },
    { name: "Salad", count: 2, calories: 200 },
  ],
};

beforeEach(() => {
  refresh.mockClear();
  notify.mockClear();
  updateProfile.mockClear();
  getHealthProfile.mockReset();
  getHealthyAlternatives.mockReset();
  currentUser = PREMIUM;
});

afterEach(cleanup);

describe("HealthView", () => {
  it("renders the weekly profile (averages, insights, top foods)", async () => {
    getHealthProfile.mockResolvedValue(profile);
    render(<HealthView />);

    expect(await screen.findByText("2200")).toBeInTheDocument();
    expect(screen.getByText(/Based on 5 logged days/)).toBeInTheDocument();
    expect(screen.getByText(/Averaging 200 kcal over your goal/)).toBeInTheDocument();
    expect(screen.getByText("Pizza")).toBeInTheDocument();
    expect(screen.getByText("Salad")).toBeInTheDocument();
  });

  it("gates the swaps button for a guest", async () => {
    currentUser = GUEST;
    getHealthProfile.mockResolvedValue(profile);
    render(<HealthView />);

    const btn = await screen.findByRole("button", { name: /Suggest healthy swaps/i });
    expect(btn).toBeDisabled();
    expect(
      screen.getByText(/Create a free account to unlock AI-powered healthy swaps/i)
    ).toBeInTheDocument();
  });

  it("renders returned swaps for a premium user", async () => {
    getHealthProfile.mockResolvedValue(profile);
    getHealthyAlternatives.mockResolvedValue([
      { food: "Pizza", alternative: "Veggie wrap", reason: "Lighter and higher in fiber." },
    ]);
    render(<HealthView />);

    const btn = await screen.findByRole("button", { name: /Suggest healthy swaps/i });
    await userEvent.click(btn);

    expect(await screen.findByText("Veggie wrap")).toBeInTheDocument();
    expect(screen.getByText(/Lighter and higher in fiber/)).toBeInTheDocument();
    expect(getHealthyAlternatives).toHaveBeenCalledWith(profile);
  });

  it("Adjust my goal calls updateProfile, refreshes, and toasts", async () => {
    getHealthProfile.mockResolvedValue(profile);
    render(<HealthView />);

    const btn = await screen.findByRole("button", { name: /Adjust my goal/i });
    await userEvent.click(btn);

    await waitFor(() => expect(updateProfile).toHaveBeenCalledTimes(1));
    const arg = updateProfile.mock.calls[0][0] as { dailyCalorieGoal: number };
    expect(typeof arg.dailyCalorieGoal).toBe("number");
    expect(refresh).toHaveBeenCalled();
    expect(notify).toHaveBeenCalled();
  });

  it("shows an error when the profile fetch fails", async () => {
    getHealthProfile.mockRejectedValue(new Error("boom"));
    render(<HealthView />);
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
  });

  it("shows a swaps error when the suggestion request fails", async () => {
    getHealthProfile.mockResolvedValue(profile);
    getHealthyAlternatives.mockRejectedValue(new Error("Gemini down"));
    render(<HealthView />);
    const btn = await screen.findByRole("button", {
      name: /Suggest healthy swaps/i,
    });
    await userEvent.click(btn);
    expect(await screen.findByText("Gemini down")).toBeInTheDocument();
  });

  it("shows the no-swaps empty state when none are returned", async () => {
    getHealthProfile.mockResolvedValue(profile);
    getHealthyAlternatives.mockResolvedValue([]);
    render(<HealthView />);
    const btn = await screen.findByRole("button", {
      name: /Suggest healthy swaps/i,
    });
    await userEvent.click(btn);
    expect(
      await screen.findByText("No swaps to suggest")
    ).toBeInTheDocument();
  });

  it("toasts an error when adjusting the goal fails", async () => {
    getHealthProfile.mockResolvedValue(profile);
    updateProfile.mockRejectedValueOnce(new Error("save failed"));
    render(<HealthView />);
    const btn = await screen.findByRole("button", { name: /Adjust my goal/i });
    await userEvent.click(btn);
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith("save failed", "error")
    );
  });

  it("renders nothing when the profile resolves to null", async () => {
    getHealthProfile.mockResolvedValue(null);
    const { container } = render(<HealthView />);
    await waitFor(() => expect(container.querySelector("h1")).toBeNull());
  });
});
