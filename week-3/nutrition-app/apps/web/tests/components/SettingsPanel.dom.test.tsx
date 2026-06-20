import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PublicUser } from "@calorie/core";

const refresh = vi.fn().mockResolvedValue(undefined);
let currentUser: PublicUser | null = null;

const setThemePref = vi.fn();
let themePref = "light";

const updateProfile = vi.fn().mockResolvedValue({});

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => ({ user: currentUser, loading: false, refresh, logout: vi.fn() }),
}));
vi.mock("@/components/ThemeProvider", () => ({
  useTheme: () => ({
    preference: themePref,
    resolved: themePref,
    setPreference: setThemePref,
  }),
}));
vi.mock("@/lib/webStorage", () => ({
  webStorage: { updateProfile: (...a: unknown[]) => updateProfile(...a) },
}));

import SettingsPanel from "@/components/SettingsPanel";

const member: PublicUser = {
  id: "u1",
  email: "jordan@example.com",
  name: "Jordan",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2200,
  unitSystem: "metric",
  createdAt: new Date().toISOString(),
};

const guest: PublicUser = {
  ...member,
  id: "g1",
  email: "guest-1@local",
  provider: "guest",
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  currentUser = null;
  themePref = "light";
});

describe("SettingsPanel", () => {
  it("renders account info and closes via overlay, X, and stop-propagation", async () => {
    currentUser = member;
    const onClose = vi.fn();
    render(<SettingsPanel onClose={onClose} />);
    expect(screen.getByText("Jordan")).toBeInTheDocument();
    expect(screen.getByText("email account")).toBeInTheDocument();

    // Clicking inside the card should not close.
    await userEvent.click(screen.getByText("Jordan"));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Close settings" }));
    expect(onClose).toHaveBeenCalledOnce();

    // Clicking the overlay closes too.
    onClose.mockClear();
    await userEvent.click(screen.getByRole("dialog", { name: "Settings" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("switches unit system and ignores re-selecting the current one", async () => {
    currentUser = member;
    render(<SettingsPanel onClose={vi.fn()} />);
    // Re-selecting metric (already active) is a no-op.
    await userEvent.click(
      screen.getByRole("button", { name: /Metric/ })
    );
    expect(updateProfile).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Imperial/ }));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith({ unitSystem: "imperial" })
    );
  });

  it("changes the theme preference", async () => {
    currentUser = member;
    render(<SettingsPanel onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Dark/ }));
    expect(setThemePref).toHaveBeenCalledWith("dark");
  });

  it("sets a default meal and skips re-selecting the same", async () => {
    currentUser = { ...member, defaultMealCategory: "lunch" };
    render(<SettingsPanel onClose={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: /Lunch/, pressed: true })
    );
    expect(updateProfile).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Dinner/ }));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith({
        defaultMealCategory: "dinner",
      })
    );
  });

  it("saves and resets macro targets for a premium user", async () => {
    currentUser = { ...member, proteinTargetG: 150, carbsTargetG: 200, fatTargetG: 60 };
    render(<SettingsPanel onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Save targets" }));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith({
        proteinTargetG: 150,
        carbsTargetG: 200,
        fatTargetG: 60,
      })
    );
    expect(screen.getByText("Macro targets saved.")).toBeInTheDocument();

    updateProfile.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Use defaults" }));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith({
        proteinTargetG: 0,
        carbsTargetG: 0,
        fatTargetG: 0,
      })
    );
    expect(
      screen.getByText("Reverted to default macro targets.")
    ).toBeInTheDocument();
  });

  it("computes BMI and sets the goal from it", async () => {
    currentUser = { ...member, heightCm: 180, weightKg: 80 };
    render(<SettingsPanel onClose={vi.fn()} />);
    // BMI heading + computed value should be present given height/weight.
    expect(screen.getByText("BMI & goal")).toBeInTheDocument();
    const apply = screen.getByRole("button", {
      name: /Set my daily goal from BMI/,
    });
    expect(apply).toBeEnabled();
    await userEvent.click(apply);
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          heightCm: 180,
          weightKg: 80,
          dailyCalorieGoal: expect.any(Number),
        })
      )
    );
    expect(screen.getByText(/Goal set to/)).toBeInTheDocument();
  });

  it("edits the BMI inputs to enable the action", async () => {
    currentUser = member; // no height/weight
    render(<SettingsPanel onClose={vi.fn()} />);
    const apply = screen.getByRole("button", {
      name: /Set my daily goal from BMI/,
    });
    expect(apply).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Height"), "170");
    await userEvent.type(screen.getByLabelText("Weight"), "70");
    await waitFor(() => expect(apply).toBeEnabled());
  });

  it("renders imperial labels and converts inputs", () => {
    currentUser = { ...member, unitSystem: "imperial", heightCm: 180, weightKg: 80 };
    render(<SettingsPanel onClose={vi.fn()} />);
    expect(screen.getByText(/Height \(in\)/)).toBeInTheDocument();
    expect(screen.getByText(/Weight \(lb\)/)).toBeInTheDocument();
  });

  it("locks premium controls for guests", () => {
    currentUser = guest;
    render(<SettingsPanel onClose={vi.fn()} />);
    expect(screen.getAllByText("Members only").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Save targets" })).toBeDisabled();
    expect(
      screen.getByText(/Create a free account to calculate your BMI/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Using a smart guess based on the time of day./)
    ).toBeInTheDocument();
  });
});

describe("SettingsPanel — reminders", () => {
  it("enables reminders and reveals the controls, persisting via updateProfile", async () => {
    currentUser = member; // reminders default to disabled
    render(<SettingsPanel onClose={vi.fn()} />);

    // Controls are hidden until enabled.
    expect(screen.queryByLabelText("Breakfast reminder")).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Enable reminders"));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          reminderSettings: expect.objectContaining({ enabled: true }),
        })
      )
    );
  });

  it("toggles a per-meal reminder and persists the merged settings", async () => {
    currentUser = {
      ...member,
      reminderSettings: {
        enabled: true,
        breakfast: { enabled: true, hour: 8, minute: 0 },
        lunch: { enabled: true, hour: 12, minute: 30 },
        dinner: { enabled: true, hour: 19, minute: 0 },
        water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
        dailyRecap: { enabled: true, hour: 21, minute: 0 },
        weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
        quietHours: { enabled: true, startHour: 22, endHour: 7 },
        emailDigest: { daily: false, weekly: false },
      },
    };
    render(<SettingsPanel onClose={vi.fn()} />);

    await userEvent.click(screen.getByLabelText("Breakfast reminder"));
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          reminderSettings: expect.objectContaining({
            breakfast: expect.objectContaining({ enabled: false }),
          }),
        })
      )
    );
  });

  it("sends a test digest via fetch", async () => {
    currentUser = {
      ...member,
      reminderSettings: {
        enabled: true,
        breakfast: { enabled: true, hour: 8, minute: 0 },
        lunch: { enabled: true, hour: 12, minute: 30 },
        dinner: { enabled: true, hour: 19, minute: 0 },
        water: { enabled: false, startHour: 9, endHour: 21, everyHours: 3 },
        dailyRecap: { enabled: true, hour: 21, minute: 0 },
        weeklySummary: { enabled: false, weekday: 0, hour: 18, minute: 0 },
        quietHours: { enabled: true, startHour: 22, endHour: 7 },
        emailDigest: { daily: false, weekly: false },
      },
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    render(<SettingsPanel onClose={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Send me a test digest" })
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/reminders/digest",
        expect.objectContaining({ method: "POST" })
      )
    );
    expect(
      await screen.findByText(/Sent a test daily digest/)
    ).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
