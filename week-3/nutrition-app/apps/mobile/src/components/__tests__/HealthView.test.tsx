/**
 * HealthView: renders the 7-day health profile, gates the premium swaps action
 * for guests, and renders AI swaps (core's suggestHealthyAlternatives mocked).
 */
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import type { Food, LogEntry, PublicUser } from "@calorie/core";
import { HealthView } from "@/components/HealthView";

// Mock the data layer: HealthView loads the last 7 days via getLog and the
// last 30 days of macro totals via getMacroSummary (for the trends chart).
const mockGetLog = jest.fn<Promise<LogEntry[]>, [string]>();
const mockGetMacroSummary = jest.fn();
jest.mock("@/lib/nativeStorage", () => ({
  nativeStorage: {
    getLog: (d: string) => mockGetLog(d),
    getMacroSummary: (from: string, to: string) =>
      mockGetMacroSummary(from, to),
    // HealthView now loads the window in one call; aggregate per-day mock data
    // across [from, to] so existing `mockGetLog` setups keep driving the test.
    getEntriesInRange: async (from: string, to: string) => {
      const out: LogEntry[] = [];
      const end = new Date(`${to}T00:00:00.000Z`);
      for (
        let d = new Date(`${from}T00:00:00.000Z`);
        d <= end;
        d.setUTCDate(d.getUTCDate() + 1)
      ) {
        out.push(...(await mockGetLog(d.toISOString().slice(0, 10))));
      }
      return out;
    },
  },
}));

// Mock only the AI call; keep all other core exports real.
const mockSuggest = jest.fn();
jest.mock("@calorie/core", () => ({
  ...jest.requireActual("@calorie/core"),
  suggestHealthyAlternatives: (...args: unknown[]) => mockSuggest(...args),
}));

const FOOD: Food = {
  id: "pizza",
  name: "Pizza",
  servingSize: "1 slice",
  baseGrams: 120,
  calories: 285,
  protein: 12,
  carbs: 36,
  fat: 10,
  isCustom: false,
};

function entry(date: string): LogEntry {
  return {
    entryId: `e-${date}`,
    logDate: date,
    food: FOOD,
    unit: "serving",
    amount: 2,
    category: "dinner",
    addedAt: `${date}T12:00:00.000Z`,
  };
}

const fullUser: PublicUser = {
  id: "u1",
  email: "a@b.com",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2000,
  unitSystem: "metric",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const guestUser: PublicUser = { ...fullUser, id: "g1", provider: "guest" };

beforeEach(() => {
  jest.clearAllMocks();
  mockGetLog.mockResolvedValue([]);
  mockGetMacroSummary.mockResolvedValue([]);
});

describe("HealthView", () => {
  it("renders the weekly profile (avg calories + insights)", async () => {
    // Two days with entries.
    mockGetLog.mockImplementation(async (d: string) =>
      d.endsWith("01") || d.endsWith("02") ? [entry(d)] : []
    );

    const { getByText, queryByLabelText } = render(
      <HealthView
        user={fullUser}
        goal={2000}
        summary={[]}
        onSaveGoal={jest.fn()}
        onUpsell={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(queryByLabelText("Loading")).toBeNull()
    );
    expect(getByText("Avg daily calories")).toBeTruthy();
    expect(getByText("Insights")).toBeTruthy();
  });

  it("gates the swaps action for guests (shows the lock banner)", async () => {
    const onUpsell = jest.fn();
    const { getByText, queryByText } = render(
      <HealthView
        user={guestUser}
        goal={2000}
        summary={[]}
        onSaveGoal={jest.fn()}
        onUpsell={onUpsell}
      />
    );

    await waitFor(() =>
      expect(getByText("Health insights are a member feature")).toBeTruthy()
    );
    // Premium-only actions are not present for guests.
    expect(queryByText("Suggest healthy swaps")).toBeNull();
    expect(queryByText("Adjust my goal")).toBeNull();
  });

  it("renders AI swaps for a premium user", async () => {
    mockSuggest.mockResolvedValue([
      { food: "Soda", alternative: "Sparkling water", reason: "Cuts sugar." },
    ]);

    const { getByText } = render(
      <HealthView
        user={fullUser}
        goal={2000}
        summary={[]}
        onSaveGoal={jest.fn()}
        onUpsell={jest.fn()}
      />
    );

    await waitFor(() => expect(getByText("Suggest healthy swaps")).toBeTruthy());
    fireEvent.press(getByText("Suggest healthy swaps"));

    await waitFor(() => expect(mockSuggest).toHaveBeenCalledTimes(1));
    expect(getByText("Soda → Sparkling water")).toBeTruthy();
    expect(getByText("Cuts sugar.")).toBeTruthy();
  });

  it("surfaces an error when the swaps lookup fails", async () => {
    // Entries so buildHealthProfile yields top foods (exercises buildSummary).
    mockGetLog.mockImplementation(async (d: string) =>
      d.endsWith("01") ? [entry(d), entry(d)] : []
    );
    mockSuggest.mockRejectedValue(new Error("AI offline"));
    const { getByText } = render(
      <HealthView
        user={fullUser}
        goal={2000}
        summary={[]}
        onSaveGoal={jest.fn()}
        onUpsell={jest.fn()}
      />
    );
    await waitFor(() => expect(getByText("Suggest healthy swaps")).toBeTruthy());
    fireEvent.press(getByText("Suggest healthy swaps"));
    await waitFor(() => expect(getByText("AI offline")).toBeTruthy());
  });

  it("recommends a goal via Adjust my goal", async () => {
    const onSaveGoal = jest.fn().mockResolvedValue(undefined);
    const { getByText } = render(
      <HealthView
        user={fullUser}
        goal={2000}
        summary={[]}
        onSaveGoal={onSaveGoal}
        onUpsell={jest.fn()}
      />
    );

    await waitFor(() => expect(getByText("Adjust my goal")).toBeTruthy());
    fireEvent.press(getByText("Adjust my goal"));
    await waitFor(() => expect(onSaveGoal).toHaveBeenCalledTimes(1));
  });
});
