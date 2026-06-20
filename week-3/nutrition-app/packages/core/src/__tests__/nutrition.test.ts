import { describe, it, expect, vi, afterEach } from "vitest";
import {
  lookupNutritionByText,
  lookupNutritionByImage,
  nutritionItemToFood,
  NutritionError,
  GEMINI_MODEL,
  type NutritionItem,
} from "../nutrition";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Build a fake Gemini Response wrapping a parsed JSON payload. */
function geminiResponse(payload: unknown, opts: { ok?: boolean; status?: number } = {}) {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload);
  return {
    ok: opts.ok ?? true,
    status: opts.status ?? 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    text: async () => text,
  } as unknown as Response;
}

function mockFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

const goodItems = {
  items: [
    {
      name: "Apple",
      servingSize: "1 medium",
      baseGrams: 182,
      calories: 95,
      protein: 0.5,
      carbs: 25,
      fat: 0.3,
    },
  ],
  note: "Assumed raw.",
};

describe("GEMINI_MODEL", () => {
  it("is the default flash model", () => {
    expect(GEMINI_MODEL).toBe("gemini-2.5-flash");
  });
});

describe("lookupNutritionByText", () => {
  it("rejects with 400 for empty description", async () => {
    await expect(lookupNutritionByText("key", "   ")).rejects.toMatchObject({
      message: "Please describe what you ate.",
      status: 400,
    });
  });

  it("rejects with 400 for undefined description", async () => {
    await expect(
      lookupNutritionByText("key", undefined as unknown as string)
    ).rejects.toBeInstanceOf(NutritionError);
  });

  it("parses a successful response and passes note through", async () => {
    const fetchFn = mockFetch(async () => geminiResponse(goodItems));
    const result = await lookupNutritionByText("key", "  an apple  ");
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe("Apple");
    expect(result.note).toBe("Assumed raw.");
    // request URL contains the model + key
    const url = fetchFn.mock.calls[0][0] as string;
    expect(url).toContain(GEMINI_MODEL);
    expect(url).toContain("key=key");
    // trimmed description is in the body
    const body = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string);
    expect(JSON.stringify(body)).toContain("an apple");
  });
});

describe("lookupNutritionByImage", () => {
  it("rejects when no image data", async () => {
    await expect(lookupNutritionByImage("key", "", "image/png")).rejects.toMatchObject({
      status: 400,
    });
  });

  it("parses a successful response", async () => {
    const fetchFn = mockFetch(async () => geminiResponse(goodItems));
    const result = await lookupNutritionByImage("key", "BASE64DATA", "image/png");
    expect(result.items[0].name).toBe("Apple");
    const body = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string);
    const parts = body.contents[0].parts;
    expect(parts[1].inline_data).toEqual({ mime_type: "image/png", data: "BASE64DATA" });
  });

  it("defaults mimeType to image/jpeg", async () => {
    const fetchFn = mockFetch(async () => geminiResponse(goodItems));
    await lookupNutritionByImage("key", "BASE64DATA", "");
    const body = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string);
    expect(body.contents[0].parts[1].inline_data.mime_type).toBe("image/jpeg");
  });
});

describe("callGemini (via public functions)", () => {
  it("throws 500 when apiKey is missing", async () => {
    mockFetch(async () => geminiResponse(goodItems));
    await expect(lookupNutritionByText("", "an apple")).rejects.toMatchObject({
      message: "Missing Gemini API key.",
      status: 500,
    });
  });

  it("wraps a network throw in a generic, non-leaky message", async () => {
    mockFetch(async () => {
      throw new Error("ECONNREFUSED");
    });
    const err = await lookupNutritionByText("key", "x").catch((e) => e as NutritionError);
    expect(err).toBeInstanceOf(NutritionError);
    // Must not leak the upstream error detail to the client.
    expect(err.message).not.toContain("ECONNREFUSED");
    expect(err.message).toMatch(/reach the AI service/i);
  });

  it("surfaces !res.ok status WITHOUT leaking the upstream body", async () => {
    const secretBody = "SECRET-UPSTREAM-DETAIL".repeat(20);
    mockFetch(async () =>
      geminiResponse(secretBody, { ok: false, status: 503 })
    );
    const err = await lookupNutritionByText("key", "x").catch((e) => e as NutritionError);
    expect(err).toBeInstanceOf(NutritionError);
    expect(err.status).toBe(503);
    expect(err.message).toContain("503");
    // The raw upstream body must never appear in the client-facing message.
    expect(err.message).not.toContain("SECRET-UPSTREAM-DETAIL");
  });

  it("surfaces a generic message for a 500 without reading the body", async () => {
    mockFetch(
      async () =>
        ({
          ok: false,
          status: 500,
          text: async () => {
            throw new Error("boom");
          },
          json: async () => ({}),
        }) as unknown as Response
    );
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining("500"),
    });
  });

  it("throws on empty model text", async () => {
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          json: async () => ({ candidates: [{ content: { parts: [{ text: "   " }] } }] }),
          text: async () => "",
        }) as unknown as Response
    );
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      message: "Gemini returned an empty response.",
    });
  });

  it("throws when candidates are missing entirely", async () => {
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          json: async () => ({}),
          text: async () => "",
        }) as unknown as Response
    );
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      message: "Gemini returned an empty response.",
    });
  });

  it("throws on invalid JSON text", async () => {
    mockFetch(async () => geminiResponse("not json {{"));
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      message: "Could not parse nutrition data from Gemini.",
    });
  });

  it("throws when zero valid items (all filtered out)", async () => {
    mockFetch(async () => geminiResponse({ items: [{ name: "   " }] }));
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      message: "No foods could be identified.",
    });
  });

  it("throws when items array is absent (defaults to empty)", async () => {
    mockFetch(async () => geminiResponse({ note: "nothing" }));
    await expect(lookupNutritionByText("key", "x")).rejects.toMatchObject({
      message: "No foods could be identified.",
    });
  });

  it("joins multiple parts and tolerates a part with no text", async () => {
    // exercises `p.text ?? ""` (line 124) and the multi-part join
    const json = JSON.stringify(goodItems);
    const half = json.slice(0, 10);
    const rest = json.slice(10);
    mockFetch(
      async () =>
        ({
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              { content: { parts: [{ text: half }, {}, { text: rest }] } },
            ],
          }),
          text: async () => "",
        }) as unknown as Response
    );
    const result = await lookupNutritionByText("key", "x");
    expect(result.items[0].name).toBe("Apple");
  });

  it("coerces a null item name to empty (then filters it out)", async () => {
    // exercises `String(it.name ?? "")` (line 138)
    mockFetch(async () =>
      geminiResponse({ items: [{ name: null }, goodItems.items[0]] })
    );
    const result = await lookupNutritionByText("key", "x");
    // the null-named item is dropped, the valid one remains
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe("Apple");
  });

  it("normalizes/clamps numbers and applies defaults", async () => {
    mockFetch(async () =>
      geminiResponse({
        items: [
          {
            name: "  Mystery  ",
            // servingSize missing -> default "1 serving"
            baseGrams: -50, // clamped to 0
            calories: "abc", // NaN -> 0
            protein: 12,
            carbs: -3, // clamped to 0
            fat: 4,
          },
        ],
      })
    );
    const result = await lookupNutritionByText("key", "x");
    expect(result.items[0]).toEqual({
      name: "Mystery",
      servingSize: "1 serving",
      baseGrams: 0,
      calories: 0,
      protein: 12,
      carbs: 0,
      fat: 4,
    });
    expect(result.note).toBeUndefined();
  });
});

describe("nutritionItemToFood", () => {
  it("maps an item to a Food with ai- id prefix and isCustom false", () => {
    const item: NutritionItem = {
      name: "Banana",
      servingSize: "1 medium",
      baseGrams: 118,
      calories: 105,
      protein: 1.3,
      carbs: 27,
      fat: 0.4,
    };
    const food = nutritionItemToFood(item);
    expect(food.id.startsWith("ai-")).toBe(true);
    expect(food.id.length).toBeGreaterThan(3);
    expect(food).toMatchObject({
      name: "Banana",
      servingSize: "1 medium",
      baseGrams: 118,
      calories: 105,
      protein: 1.3,
      carbs: 27,
      fat: 0.4,
      isCustom: false,
    });
  });
});
