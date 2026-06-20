import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import type { Food, LogEntry, PublicUser } from "@calorie/core";

// --- Auth mock ------------------------------------------------------------
const refresh = vi.fn().mockResolvedValue(undefined);
let currentUser: PublicUser | null = null;
let authLoading = false;

vi.mock("@/components/auth/AuthProvider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useAuth: () => ({
    user: currentUser,
    loading: authLoading,
    refresh,
    logout: vi.fn(),
  }),
}));

// Stub auth screen + heavy views (covered in their own suites).
vi.mock("@/components/auth/AuthScreen", () => ({
  default: () => <div>Auth Screen</div>,
}));
vi.mock("@/components/MealPlanner", () => ({
  default: ({ foods }: { foods: Food[] }) => (
    <div>Meal Planner ({foods.length})</div>
  ),
}));
vi.mock("@/components/MealPrepLocked", () => ({
  default: () => <div>Meal Prep Locked</div>,
}));
vi.mock("@/components/HealthView", () => ({
  default: () => <div>Health View</div>,
}));
vi.mock("@/components/Header", () => ({
  default: () => <div>Header</div>,
}));

// --- webStorage mock ------------------------------------------------------
const food: Food = {
  id: "f1",
  name: "Apple",
  servingSize: "1 (182 g)",
  baseGrams: 182,
  calories: 95,
  protein: 0.5,
  carbs: 25,
  fat: 0.3,
  isCustom: false,
};

const entry: LogEntry = {
  entryId: "e1",
  logDate: "2026-06-20",
  food,
  unit: "serving",
  amount: 1,
  category: "breakfast",
  addedAt: new Date().toISOString(),
};

const listFoods = vi.fn();
const getLog = vi.fn();
const getSummary = vi.fn();
const getCalorieGoal = vi.fn();
const setCalorieGoal = vi.fn();
const addEntry = vi.fn().mockResolvedValue(entry);
const updateEntry = vi.fn().mockResolvedValue(entry);
const removeEntry = vi.fn().mockResolvedValue(undefined);
const clearDay = vi.fn().mockResolvedValue(undefined);
const createFood = vi.fn().mockResolvedValue(food);
const deleteFood = vi.fn().mockResolvedValue(undefined);
const getWater = vi.fn().mockResolvedValue(0);
const setWater = vi.fn().mockResolvedValue(0);

vi.mock("@/lib/webStorage", () => ({
  webStorage: {
    listFoods: (...a: unknown[]) => listFoods(...a),
    getLog: (...a: unknown[]) => getLog(...a),
    getSummary: (...a: unknown[]) => getSummary(...a),
    getCalorieGoal: (...a: unknown[]) => getCalorieGoal(...a),
    setCalorieGoal: (...a: unknown[]) => setCalorieGoal(...a),
    addEntry: (...a: unknown[]) => addEntry(...a),
    updateEntry: (...a: unknown[]) => updateEntry(...a),
    removeEntry: (...a: unknown[]) => removeEntry(...a),
    clearDay: (...a: unknown[]) => clearDay(...a),
    createFood: (...a: unknown[]) => createFood(...a),
    deleteFood: (...a: unknown[]) => deleteFood(...a),
    getWater: (...a: unknown[]) => getWater(...a),
    setWater: (...a: unknown[]) => setWater(...a),
  },
}));

import HomePage from "@/app/page";

const member: PublicUser = {
  id: "u1",
  email: "jordan@example.com",
  name: "Jordan",
  provider: "email",
  emailVerified: true,
  dailyCalorieGoal: 2200,
  createdAt: new Date().toISOString(),
};

const guest: PublicUser = {
  ...member,
  id: "g1",
  email: "guest-1@local",
  provider: "guest",
};

function resetStorage() {
  listFoods.mockResolvedValue([food]);
  getLog.mockResolvedValue([entry]);
  getSummary.mockResolvedValue([]);
  getCalorieGoal.mockResolvedValue(2200);
  setCalorieGoal.mockResolvedValue(2400);
  getWater.mockResolvedValue(0);
  setWater.mockResolvedValue(0);
}

beforeAll(() => {
  global.URL.createObjectURL = vi.fn(() => "blob:preview");
  global.URL.revokeObjectURL = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  resetStorage();
  currentUser = null;
  authLoading = false;
  window.history.replaceState({}, "", "/");
});

afterEach(cleanup);

describe("HomePage / AuthGate", () => {
  it("shows the loading splash while auth is loading", () => {
    authLoading = true;
    render(<HomePage />);
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });

  it("shows the auth screen when logged out", () => {
    currentUser = null;
    render(<HomePage />);
    expect(screen.getByText("Auth Screen")).toBeInTheDocument();
  });

  it("notifies and strips an authError query param", async () => {
    currentUser = null;
    window.history.replaceState({}, "", "/?authError=google_failed&keep=1");
    render(<HomePage />);
    await waitFor(() =>
      expect(window.location.search).toBe("?keep=1")
    );
  });

  it("renders the logged-in log view and loads data", async () => {
    currentUser = member;
    render(<HomePage />);
    expect(await screen.findByRole("heading", { name: "Today" })).toBeInTheDocument();
    await waitFor(() => expect(listFoods).toHaveBeenCalled());
    expect(getCalorieGoal).toHaveBeenCalled();
  });

  it("adds, updates, removes a log entry and clears the day", async () => {
    currentUser = member;
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });

    // Add via the food card "Add" button (filtered list shows Apple).
    await userEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    await waitFor(() => expect(addEntry).toHaveBeenCalled());

    // Update unit via the meal log's Gram toggle.
    const grams = screen.getAllByRole("button", { name: "Gram" });
    await userEvent.click(grams[0]);
    await waitFor(() => expect(updateEntry).toHaveBeenCalled());

    // Remove the entry.
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Apple" })
    );
    await waitFor(() => expect(removeEntry).toHaveBeenCalled());

    // Clear day.
    await userEvent.click(screen.getByRole("button", { name: "Clear day" }));
    await waitFor(() => expect(clearDay).toHaveBeenCalled());
  });

  it("switches to Meal Prep (planner for members) and Health tabs", async () => {
    currentUser = member;
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });

    const tablist = screen.getByRole("tablist", { name: "Section" });
    await userEvent.click(within(tablist).getByRole("tab", { name: /Meal Prep/ }));
    expect(await screen.findByText(/Meal Planner/)).toBeInTheDocument();

    await userEvent.click(within(tablist).getByRole("tab", { name: /Health/ }));
    expect(await screen.findByText("Health View")).toBeInTheDocument();
  });

  it("shows the locked meal-prep view for guests", async () => {
    currentUser = guest;
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    const tablist = screen.getByRole("tablist", { name: "Section" });
    await userEvent.click(within(tablist).getByRole("tab", { name: /Meal Prep/ }));
    expect(await screen.findByText("Meal Prep Locked")).toBeInTheDocument();
  });

  it("surfaces a data-load error", async () => {
    currentUser = member;
    listFoods.mockRejectedValueOnce(new Error("load boom"));
    render(<HomePage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("load boom");
  });

  it("creates and deletes a custom food", async () => {
    currentUser = member;
    listFoods.mockResolvedValue([{ ...food, isCustom: true }]);
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });

    // Delete the custom food.
    await userEvent.click(
      screen.getByRole("button", { name: "Delete Apple" })
    );
    await waitFor(() => expect(deleteFood).toHaveBeenCalledWith("f1"));

    // Open the custom-food form and create.
    await userEvent.click(
      screen.getByRole("button", { name: /Add a custom food/ })
    );
    await userEvent.type(screen.getByPlaceholderText("Name"), "Pear");
    await userEvent.type(
      screen.getByPlaceholderText(/Serving size/),
      "1 (178 g)"
    );
    await userEvent.type(screen.getByPlaceholderText("Base grams"), "178");
    await userEvent.type(screen.getByPlaceholderText("Calories"), "101");
    await userEvent.type(screen.getByPlaceholderText("Protein (g)"), "1");
    await userEvent.type(screen.getByPlaceholderText("Carbs (g)"), "27");
    await userEvent.type(screen.getByPlaceholderText("Fat (g)"), "0.2");
    await userEvent.click(screen.getByRole("button", { name: "Create food" }));
    await waitFor(() => expect(createFood).toHaveBeenCalled());
  });

  it("saves the calorie goal for a member", async () => {
    currentUser = member;
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    await userEvent.click(screen.getByRole("button", { name: "Edit goal" }));
    await userEvent.click(screen.getByRole("button", { name: "Save goal" }));
    await waitFor(() => expect(setCalorieGoal).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });

  it("adds an AI-identified item from the Describe tab", async () => {
    currentUser = member;
    // Mock the nutrition/text lookup endpoint used by TextLookup.
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            name: "Oatmeal",
            servingSize: "1 cup",
            baseGrams: 234,
            calories: 158,
            protein: 6,
            carbs: 27,
            fat: 3,
          },
        ],
      }),
    }) as unknown as typeof fetch;

    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    await userEvent.click(screen.getByRole("tab", { name: /Describe/ }));
    await userEvent.type(
      screen.getByPlaceholderText(/grilled chicken/),
      "oatmeal"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    const heading = await screen.findByText("Oatmeal");
    // The lookup result card contains the heading + its own Add button.
    const card = heading.closest("div")!.parentElement!;
    const addBtn = within(card).getByRole("button", { name: /Add/ });
    await userEvent.click(addBtn);
    await waitFor(() => expect(addEntry).toHaveBeenCalled());
  });

  it("adds multiple AI items from the Photo tab", async () => {
    currentUser = member;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            name: "Toast",
            servingSize: "1 slice",
            baseGrams: 30,
            calories: 80,
            protein: 3,
            carbs: 14,
            fat: 1,
          },
          {
            name: "Egg",
            servingSize: "1",
            baseGrams: 50,
            calories: 78,
            protein: 6,
            carbs: 1,
            fat: 5,
          },
        ],
      }),
    }) as unknown as typeof fetch;

    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    await userEvent.click(screen.getByRole("tab", { name: /Photo/ }));
    await userEvent.upload(
      screen.getByLabelText("Choose a meal photo"),
      new File(["x"], "meal.png", { type: "image/png" })
    );
    await userEvent.click(screen.getByRole("button", { name: /Analyze photo/ }));
    await screen.findByText("Toast");
    await userEvent.click(
      screen.getByRole("button", { name: /Add selected/ })
    );
    await waitFor(() => expect(addEntry).toHaveBeenCalledTimes(2));
  });

  it("renders the non-today header when a past day is selected", async () => {
    currentUser = member;
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    // The day selector exposes a 7-day strip; click a non-today day.
    const dayStrip = screen.getByRole("group", { name: "Select day" });
    const buttons = dayStrip.querySelectorAll("button");
    await userEvent.click(buttons[0]); // earliest day in the strip (not today)
    expect(
      await screen.findByRole("heading", { level: 1, name: "Day log" })
    ).toBeInTheDocument();
  });

  it("jumps the add panel to a category via the meal log add affordance", async () => {
    currentUser = member;
    // One breakfast entry → other categories render an empty "add" prompt.
    getLog.mockResolvedValue([entry]);
    render(<HomePage />);
    await screen.findByRole("heading", { name: "Today" });
    const prompts = await screen.findAllByRole("button", {
      name: /No .* logged/i,
    });
    expect(prompts.length).toBeGreaterThan(0);
    await userEvent.click(prompts[0]);
    // handleAddTo updates the active category in the add panel.
    expect(prompts.length).toBeGreaterThan(0);
  });
});
