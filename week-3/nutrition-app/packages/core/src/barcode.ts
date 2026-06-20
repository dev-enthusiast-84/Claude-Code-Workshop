import { NutritionError, type NutritionItem } from "./nutrition";

/**
 * Packaged-food lookup by barcode via the public Open Food Facts API.
 *
 * Returns a `NutritionItem` (same shape AI lookups produce) so a scanned product
 * flows through the existing "add to log" path unchanged. No API key required;
 * both platforms call it directly (mobile scans with the camera, web accepts a
 * typed/scanned barcode). The HTTP call is injectable for testing.
 */

const OFF_ENDPOINT = "https://world.openfoodfacts.org/api/v2/product";
const OFF_FIELDS = "product_name,brands,serving_size,serving_quantity,nutriments";

/** EAN-8 / UPC-A / EAN-13 etc. — 8 to 14 digits. */
export function isValidBarcode(code: string): boolean {
  return /^\d{8,14}$/.test(code.trim());
}

/** Strip everything but digits (scanners/inputs can include spaces). */
export function normalizeBarcode(code: string): string {
  return code.replace(/\D/g, "");
}

interface OffNutriments {
  "energy-kcal_100g"?: number;
  "energy-kcal_serving"?: number;
  proteins_100g?: number;
  proteins_serving?: number;
  carbohydrates_100g?: number;
  carbohydrates_serving?: number;
  fat_100g?: number;
  fat_serving?: number;
  fiber_100g?: number;
  fiber_serving?: number;
  sugars_100g?: number;
  sugars_serving?: number;
  // Open Food Facts reports sodium in GRAMS; we convert to mg on read.
  sodium_100g?: number;
  sodium_serving?: number;
}

interface OffProduct {
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: OffNutriments;
}

interface OffResponse {
  status?: number;
  product?: OffProduct;
}

export interface BarcodeLookupOptions {
  /** Injectable fetch (defaults to global fetch) — handy for tests. */
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Convert an optional grams value to milligrams (for sodium from OFF). */
const gToMg = (g: number | undefined): number | undefined =>
  g === undefined ? undefined : g * 1000;

const round1opt = (n: number | undefined): number | undefined =>
  n === undefined ? undefined : round1(n);

function clean(item: NutritionItem): NutritionItem {
  return {
    ...item,
    calories: Math.round(item.calories),
    protein: round1(item.protein),
    carbs: round1(item.carbs),
    fat: round1(item.fat),
    fiber: round1opt(item.fiber),
    sugar: round1opt(item.sugar),
    sodium: item.sodium === undefined ? undefined : Math.round(item.sodium),
  };
}

/**
 * Map an Open Food Facts product to a `NutritionItem`. Prefers per-serving
 * values when a serving size is known, else falls back to per-100 g. Returns
 * null when the product carries no usable energy value.
 */
export function offProductToItem(
  barcode: string,
  product: OffProduct
): NutritionItem | null {
  const n = product.nutriments ?? {};
  const brand = product.brands?.split(",")[0]?.trim();
  const base = product.product_name?.trim() || `Item ${barcode}`;
  const name = brand ? `${base} (${brand})` : base;

  const servingQty = num(product.serving_quantity);
  const kcalServing = num(n["energy-kcal_serving"]);
  if (servingQty && servingQty > 0 && kcalServing !== undefined) {
    return clean({
      name,
      servingSize: product.serving_size?.trim() || `${servingQty} g`,
      baseGrams: servingQty,
      calories: kcalServing,
      protein: num(n.proteins_serving) ?? 0,
      carbs: num(n.carbohydrates_serving) ?? 0,
      fat: num(n.fat_serving) ?? 0,
      fiber: num(n.fiber_serving),
      sugar: num(n.sugars_serving),
      // OFF sodium is in grams → mg.
      sodium: gToMg(num(n.sodium_serving)),
    });
  }

  const kcal100 = num(n["energy-kcal_100g"]);
  if (kcal100 === undefined) return null;
  return clean({
    name,
    servingSize: "100 g",
    baseGrams: 100,
    calories: kcal100,
    protein: num(n.proteins_100g) ?? 0,
    carbs: num(n.carbohydrates_100g) ?? 0,
    fat: num(n.fat_100g) ?? 0,
    fiber: num(n.fiber_100g),
    sugar: num(n.sugars_100g),
    sodium: gToMg(num(n.sodium_100g)),
  });
}

/**
 * Look up a packaged food by barcode. Resolves to a `NutritionItem`, or `null`
 * when the product isn't in the database (or has no usable nutrition). Throws a
 * `NutritionError` for invalid input / network / server failures.
 */
export async function lookupBarcode(
  code: string,
  opts: BarcodeLookupOptions = {}
): Promise<NutritionItem | null> {
  const barcode = normalizeBarcode(code);
  if (!isValidBarcode(barcode)) {
    throw new NutritionError("Enter a valid 8–14 digit barcode.", 400);
  }

  const doFetch = opts.fetchImpl ?? fetch;
  const url = `${OFF_ENDPOINT}/${barcode}.json?fields=${OFF_FIELDS}`;

  let res: Response;
  try {
    res = await doFetch(url, {
      signal: opts.signal,
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new NutritionError(
      "Couldn’t reach the food database. Check your connection.",
      0
    );
  }

  if (!res.ok) {
    throw new NutritionError("Barcode lookup failed. Please try again.", res.status);
  }

  const data = (await res.json()) as OffResponse;
  if (data.status !== 1 || !data.product) return null; // not found
  return offProductToItem(barcode, data.product);
}
