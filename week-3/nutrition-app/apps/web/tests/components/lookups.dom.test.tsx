import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NutritionResult } from "@calorie/core";
import AddFoodForm from "@/components/AddFoodForm";
import TextLookup from "@/components/TextLookup";
import PhotoLookup from "@/components/PhotoLookup";
import BarcodeLookup from "@/components/BarcodeLookup";

beforeAll(() => {
  // jsdom lacks object-URL support used by PhotoLookup's preview.
  global.URL.createObjectURL = vi.fn(() => "blob:preview");
  global.URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  global.fetch = vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  }) as unknown as typeof fetch;
}

const result: NutritionResult = {
  note: "approximate",
  items: [
    {
      name: "Grilled Chicken",
      servingSize: "100 g",
      baseGrams: 100,
      calories: 165,
      protein: 31,
      carbs: 0,
      fat: 3.6,
    },
    {
      name: "White Rice",
      servingSize: "1 cup",
      baseGrams: 158,
      calories: 205,
      protein: 4,
      carbs: 45,
      fat: 0.4,
    },
  ],
};

describe("AddFoodForm", () => {
  it("toggles open, validates, and submits a valid food", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<AddFoodForm onCreate={onCreate} />);

    await userEvent.click(
      screen.getByRole("button", { name: /Add a custom food/ })
    );
    // Submit empty → validation errors, no create.
    await userEvent.click(screen.getByRole("button", { name: "Create food" }));
    expect(onCreate).not.toHaveBeenCalled();

    await userEvent.type(screen.getByPlaceholderText("Name"), "Banana");
    await userEvent.type(
      screen.getByPlaceholderText(/Serving size/),
      "1 medium (118 g)"
    );
    await userEvent.type(screen.getByPlaceholderText("Base grams"), "118");
    await userEvent.type(screen.getByPlaceholderText("Calories"), "105");
    await userEvent.type(screen.getByPlaceholderText("Protein (g)"), "1.3");
    await userEvent.type(screen.getByPlaceholderText("Carbs (g)"), "27");
    await userEvent.type(screen.getByPlaceholderText("Fat (g)"), "0.4");
    // Optional micronutrients (fiber/sugar in g, sodium in mg).
    await userEvent.type(screen.getByPlaceholderText("Fiber (g)"), "3.1");
    await userEvent.type(screen.getByPlaceholderText("Sugar (g)"), "14");
    await userEvent.type(screen.getByPlaceholderText("Sodium (mg)"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Create food" }));

    await waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
    const created = onCreate.mock.calls[0][0];
    expect(created.name).toBe("Banana");
    // Micronutrients are parsed to numbers and passed through.
    expect(created.fiber).toBe(3.1);
    expect(created.sugar).toBe(14);
    expect(created.sodium).toBe(1);
  });

  it("omits micronutrients left blank and still creates the food", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<AddFoodForm onCreate={onCreate} />);

    await userEvent.click(
      screen.getByRole("button", { name: /Add a custom food/ })
    );
    await userEvent.type(screen.getByPlaceholderText("Name"), "Plain rice");
    await userEvent.type(
      screen.getByPlaceholderText(/Serving size/),
      "1 cup (158 g)"
    );
    await userEvent.type(screen.getByPlaceholderText("Base grams"), "158");
    await userEvent.type(screen.getByPlaceholderText("Calories"), "205");
    await userEvent.type(screen.getByPlaceholderText("Protein (g)"), "4");
    await userEvent.type(screen.getByPlaceholderText("Carbs (g)"), "45");
    await userEvent.type(screen.getByPlaceholderText("Fat (g)"), "0.4");
    await userEvent.click(screen.getByRole("button", { name: "Create food" }));

    await waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
    const created = onCreate.mock.calls[0][0];
    expect(created.name).toBe("Plain rice");
    // Blank micronutrient inputs are not coerced to 0.
    expect(created.fiber).toBeUndefined();
    expect(created.sugar).toBeUndefined();
    expect(created.sodium).toBeUndefined();
  });
});

describe("TextLookup", () => {
  it("shows an error when the description is empty", async () => {
    render(<TextLookup onAddItem={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    expect(screen.getByText("Please describe what you ate.")).toBeInTheDocument();
  });

  it("looks up nutrition and adds an item", async () => {
    mockFetchOnce(result);
    const onAddItem = vi.fn().mockResolvedValue(undefined);
    render(<TextLookup onAddItem={onAddItem} />);
    await userEvent.type(
      screen.getByPlaceholderText(/grilled chicken/),
      "chicken and rice"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    expect(await screen.findByText("Grilled Chicken")).toBeInTheDocument();
    expect(screen.getByText("approximate")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    await waitFor(() =>
      expect(onAddItem).toHaveBeenCalledWith(result.items[0])
    );
  });

  it("surfaces a server error body", async () => {
    mockFetchOnce({ error: "rate limited" }, false, 429);
    render(<TextLookup onAddItem={vi.fn()} />);
    await userEvent.type(
      screen.getByPlaceholderText(/grilled chicken/),
      "x"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("rate limited");
  });

  it("uses the generic message when fetch rejects with a non-Error", async () => {
    global.fetch = vi
      .fn()
      .mockRejectedValue("boom") as unknown as typeof fetch;
    render(<TextLookup onAddItem={vi.fn()} />);
    await userEvent.type(screen.getByPlaceholderText(/grilled chicken/), "x");
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not look up nutrition/
    );
  });

  it("falls back to a status message when the body has no error", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("no json");
      },
    }) as unknown as typeof fetch;
    render(<TextLookup onAddItem={vi.fn()} />);
    await userEvent.type(screen.getByPlaceholderText(/grilled chicken/), "x");
    await userEvent.click(
      screen.getByRole("button", { name: /Look up nutrition/ })
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Lookup failed \(500\)/
    );
  });
});

describe("PhotoLookup", () => {
  function makeFile() {
    return new File(["x"], "meal.png", { type: "image/png" });
  }

  it("requires a photo before analyzing", async () => {
    render(<PhotoLookup onAddItems={vi.fn()} />);
    // Button is disabled with no file; force the no-file branch by enabling.
    const analyze = screen.getByRole("button", { name: /Analyze photo/ });
    expect(analyze).toBeDisabled();
  });

  it("uploads, selects items, toggles, and adds selected", async () => {
    mockFetchOnce(result);
    const onAddItems = vi.fn().mockResolvedValue(undefined);
    render(<PhotoLookup onAddItems={onAddItems} />);

    const input = screen.getByLabelText("Choose a meal photo");
    await userEvent.upload(input, makeFile());
    await userEvent.click(screen.getByRole("button", { name: /Analyze photo/ }));

    expect(await screen.findByText("Grilled Chicken")).toBeInTheDocument();
    // Both selected by default → uncheck the first.
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(2);
    await userEvent.click(checkboxes[0]);
    await userEvent.click(
      screen.getByRole("button", { name: /Add selected/ })
    );
    await waitFor(() => expect(onAddItems).toHaveBeenCalledOnce());
    expect(onAddItems.mock.calls[0][0]).toEqual([result.items[1]]);
  });

  it("shows an error if analysis fails", async () => {
    mockFetchOnce({ error: "bad image" }, false, 422);
    render(<PhotoLookup onAddItems={vi.fn()} />);
    await userEvent.upload(
      screen.getByLabelText("Choose a meal photo"),
      makeFile()
    );
    await userEvent.click(screen.getByRole("button", { name: /Analyze photo/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("bad image");
  });

  it("lets the user choose a different photo", async () => {
    render(<PhotoLookup onAddItems={vi.fn()} />);
    await userEvent.upload(
      screen.getByLabelText("Choose a meal photo"),
      makeFile()
    );
    expect(await screen.findByAltText(/Preview of the meal/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Choose a different photo" })
    ).toBeInTheDocument();
  });
});

describe("BarcodeLookup", () => {
  it("disables lookup for an invalid barcode and strips non-digits", async () => {
    render(<BarcodeLookup onAddItem={vi.fn()} />);
    const input = screen.getByPlaceholderText("Enter a barcode number");
    await userEvent.type(input, "ab12");
    expect(input).toHaveValue("12");
    expect(screen.getByRole("button", { name: /Look up/ })).toBeDisabled();
  });

  it("looks up a valid barcode and adds the item", async () => {
    mockFetchOnce({ item: result.items[0] });
    const onAddItem = vi.fn().mockResolvedValue(undefined);
    render(<BarcodeLookup onAddItem={onAddItem} />);
    await userEvent.type(
      screen.getByPlaceholderText("Enter a barcode number"),
      "0123456789012"
    );
    await userEvent.click(screen.getByRole("button", { name: /Look up/ }));
    expect(await screen.findByText("Grilled Chicken")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Add to log/ })
    );
    await waitFor(() => expect(onAddItem).toHaveBeenCalledOnce());
  });

  it("shows a not-found message when no product matches", async () => {
    mockFetchOnce({ item: null });
    render(<BarcodeLookup onAddItem={vi.fn()} />);
    await userEvent.type(
      screen.getByPlaceholderText("Enter a barcode number"),
      "0123456789012"
    );
    await userEvent.click(screen.getByRole("button", { name: /Look up/ }));
    expect(
      await screen.findByText("No product found for that barcode.")
    ).toBeInTheDocument();
  });

  it("shows an error from the server", async () => {
    mockFetchOnce({ error: "upstream" }, false, 502);
    render(<BarcodeLookup onAddItem={vi.fn()} />);
    await userEvent.type(
      screen.getByPlaceholderText("Enter a barcode number"),
      "0123456789012"
    );
    await userEvent.click(screen.getByRole("button", { name: /Look up/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("upstream");
  });

  it("uses the generic message when fetch rejects with a non-Error", async () => {
    global.fetch = vi
      .fn()
      .mockRejectedValue("boom") as unknown as typeof fetch;
    render(<BarcodeLookup onAddItem={vi.fn()} />);
    await userEvent.type(
      screen.getByPlaceholderText("Enter a barcode number"),
      "0123456789012"
    );
    await userEvent.click(screen.getByRole("button", { name: /Look up/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not look up that barcode/
    );
  });
});
