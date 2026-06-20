import { describe, it, expect } from "vitest";
import {
  isValidBarcode,
  lookupBarcode,
  normalizeBarcode,
  offProductToItem,
} from "../barcode";
import { NutritionError } from "../nutrition";

describe("isValidBarcode / normalizeBarcode", () => {
  it("accepts 8–14 digit codes", () => {
    expect(isValidBarcode("0123456789012")).toBe(true);
    expect(isValidBarcode("12345678")).toBe(true);
  });
  it("rejects too-short / non-numeric codes", () => {
    expect(isValidBarcode("123")).toBe(false);
    expect(isValidBarcode("abcdefgh")).toBe(false);
  });
  it("strips non-digits", () => {
    expect(normalizeBarcode(" 012 345 678 901 ")).toBe("012345678901");
  });
});

describe("offProductToItem", () => {
  it("prefers per-serving values when a serving size is known", () => {
    const item = offProductToItem("123", {
      product_name: "Greek Yogurt",
      brands: "Acme, Other",
      serving_size: "170 g",
      serving_quantity: 170,
      nutriments: {
        "energy-kcal_serving": 100,
        proteins_serving: 17.2,
        carbohydrates_serving: 6.1,
        fat_serving: 0.66,
        "energy-kcal_100g": 59,
      },
    });
    expect(item).not.toBeNull();
    expect(item!.name).toBe("Greek Yogurt (Acme)");
    expect(item!.baseGrams).toBe(170);
    expect(item!.servingSize).toBe("170 g");
    expect(item!.calories).toBe(100);
    expect(item!.protein).toBe(17.2);
  });

  it("falls back to per-100g when no serving info", () => {
    const item = offProductToItem("123", {
      product_name: "Olive Oil",
      nutriments: { "energy-kcal_100g": 884, fat_100g: 100 },
    });
    expect(item).not.toBeNull();
    expect(item!.baseGrams).toBe(100);
    expect(item!.servingSize).toBe("100 g");
    expect(item!.calories).toBe(884);
    expect(item!.fat).toBe(100);
  });

  it("returns null when there's no usable energy value", () => {
    expect(
      offProductToItem("123", { product_name: "Mystery", nutriments: {} })
    ).toBeNull();
  });

  it("uses a fallback name when product_name is missing", () => {
    const item = offProductToItem("5012345678900", {
      nutriments: { "energy-kcal_100g": 200 },
    });
    expect(item!.name).toBe("Item 5012345678900");
  });
});

function mockFetch(payload: unknown, ok = true, status = 200): typeof fetch {
  return (async () =>
    ({
      ok,
      status,
      json: async () => payload,
    }) as Response) as unknown as typeof fetch;
}

describe("lookupBarcode", () => {
  it("rejects an invalid barcode before any network call", async () => {
    await expect(lookupBarcode("123")).rejects.toBeInstanceOf(NutritionError);
  });

  it("maps a found product", async () => {
    const item = await lookupBarcode("0123456789012", {
      fetchImpl: mockFetch({
        status: 1,
        product: {
          product_name: "Oat Bar",
          nutriments: { "energy-kcal_100g": 380, proteins_100g: 8 },
        },
      }),
    });
    expect(item?.name).toBe("Oat Bar");
    expect(item?.calories).toBe(380);
  });

  it("returns null when the product isn't found (status 0)", async () => {
    const item = await lookupBarcode("0123456789012", {
      fetchImpl: mockFetch({ status: 0 }),
    });
    expect(item).toBeNull();
  });

  it("throws NutritionError on a non-OK response", async () => {
    await expect(
      lookupBarcode("0123456789012", { fetchImpl: mockFetch({}, false, 503) })
    ).rejects.toBeInstanceOf(NutritionError);
  });

  it("throws NutritionError on a network failure", async () => {
    const failing = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    await expect(
      lookupBarcode("0123456789012", { fetchImpl: failing })
    ).rejects.toBeInstanceOf(NutritionError);
  });
});
