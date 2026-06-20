import type { Food } from "./types";
import { genId } from "./ids";

/**
 * Shared Gemini nutrition client used by BOTH platforms:
 * - Web wraps these in server-side Route Handlers (key from process.env).
 * - Mobile calls them directly (key from EXPO_PUBLIC_GEMINI_API_KEY).
 *
 * Implemented against the Gemini REST API with fetch (works in Node 18+ and
 * React Native/Hermes) so no platform-specific SDK is required.
 */

/** Default model. Multimodal, fast, supports structured JSON output. */
export const GEMINI_MODEL = "gemini-2.5-flash";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/** One identified food with estimated per-serving nutrition. */
export interface NutritionItem {
  name: string;
  /** Human-readable serving, e.g. "1 cup", "150 g". */
  servingSize: string;
  /** Grams in that serving (enables gram-mode scaling once logged). */
  baseGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Optional micronutrients: fiber (g), sugar (g), sodium (mg). */
  fiber?: number;
  sugar?: number;
  sodium?: number;
}

export interface NutritionResult {
  items: NutritionItem[];
  /** Optional model note, e.g. an assumption it made. */
  note?: string;
}

/** Error thrown for any Gemini lookup failure (surfaced to the UI). */
export class NutritionError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "NutritionError";
    this.status = status;
  }
}

/** OpenAPI-style schema constraining Gemini to structured nutrition JSON. */
const NUTRITION_SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          servingSize: { type: "STRING" },
          baseGrams: { type: "NUMBER" },
          calories: { type: "NUMBER" },
          protein: { type: "NUMBER" },
          carbs: { type: "NUMBER" },
          fat: { type: "NUMBER" },
          fiber: { type: "NUMBER" },
          sugar: { type: "NUMBER" },
          sodium: { type: "NUMBER" },
        },
        required: ["name", "servingSize", "baseGrams", "calories", "protein", "carbs", "fat"],
      },
    },
    note: { type: "STRING" },
  },
  required: ["items"],
} as const;

const SYSTEM_INSTRUCTION =
  "You are a nutrition estimation expert. Identify each distinct food/drink and " +
  "estimate its nutrition for one reasonable serving. Return `baseGrams` as the gram " +
  "weight of that serving, `calories` in kcal, and `protein`/`carbs`/`fat` in grams. " +
  "Also estimate `fiber` and `sugar` in grams and `sodium` in milligrams when reasonable. " +
  "Split a described meal into one item per distinct food. Make reasonable assumptions " +
  "for typical preparation; put any notable assumption in `note`. Numbers only — no units in numeric fields.";

interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

async function callGemini(
  apiKey: string,
  parts: GeminiPart[],
  model: string = GEMINI_MODEL
): Promise<NutritionResult> {
  if (!apiKey) {
    throw new NutritionError("Missing Gemini API key.", 500);
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: NUTRITION_SCHEMA,
          temperature: 0.2,
        },
      }),
    });
  } catch (e) {
    throw new NutritionError("Couldn't reach the AI service. Check your connection and try again.");
  }

  if (!res.ok) {
    throw new NutritionError(`The AI service is unavailable (${res.status}). Please try again.`, res.status);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) {
    throw new NutritionError("Gemini returned an empty response.");
  }

  let parsed: NutritionResult;
  try {
    parsed = JSON.parse(text) as NutritionResult;
  } catch {
    throw new NutritionError("Could not parse nutrition data from Gemini.");
  }

  // Optional micronutrient: a non-negative number, or undefined when absent.
  const optNum = (v: unknown): number | undefined => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const items = (parsed.items ?? [])
    .map((it) => ({
      name: String(it.name ?? "").trim(),
      servingSize: String(it.servingSize ?? "1 serving").trim(),
      baseGrams: Math.max(0, Number(it.baseGrams) || 0),
      calories: Math.max(0, Number(it.calories) || 0),
      protein: Math.max(0, Number(it.protein) || 0),
      carbs: Math.max(0, Number(it.carbs) || 0),
      fat: Math.max(0, Number(it.fat) || 0),
      fiber: optNum(it.fiber),
      sugar: optNum(it.sugar),
      sodium: optNum(it.sodium),
    }))
    .filter((it) => it.name.length > 0);

  if (items.length === 0) {
    throw new NutritionError("No foods could be identified.");
  }
  return { items, note: parsed.note };
}

/** Estimate nutrition from a free-text meal description. */
export function lookupNutritionByText(apiKey: string, description: string): Promise<NutritionResult> {
  const text = description?.trim();
  if (!text) {
    return Promise.reject(new NutritionError("Please describe what you ate.", 400));
  }
  return callGemini(apiKey, [{ text: `Meal description:\n"""${text}"""` }]);
}

/** Estimate nutrition from a meal photo (base64-encoded image bytes). */
export function lookupNutritionByImage(
  apiKey: string,
  base64Data: string,
  mimeType: string
): Promise<NutritionResult> {
  if (!base64Data) {
    return Promise.reject(new NutritionError("No image provided.", 400));
  }
  return callGemini(apiKey, [
    { text: "Identify every food in this meal photo and estimate each item's nutrition." },
    { inline_data: { mime_type: mimeType || "image/jpeg", data: base64Data } },
  ]);
}

/** One AI-suggested healthier swap. */
export interface HealthySwap {
  food: string;
  alternative: string;
  reason: string;
}

const SWAPS_SCHEMA = {
  type: "OBJECT",
  properties: {
    suggestions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          food: { type: "STRING" },
          alternative: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["food", "alternative", "reason"],
      },
    },
  },
  required: ["suggestions"],
} as const;

/**
 * Ask Gemini for healthier alternatives given a short summary of the week's
 * eating + the user's most-logged foods. Premium feature (callers gate it).
 */
export async function suggestHealthyAlternatives(
  apiKey: string,
  summary: string
): Promise<HealthySwap[]> {
  if (!apiKey) throw new NutritionError("Missing Gemini API key.", 500);
  let res: Response;
  try {
    res = await fetch(`${BASE}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "You are a registered dietitian. Given a summary of someone's week of eating, " +
                "propose 3-6 specific, realistic healthier swaps. Each: the food to swap, a " +
                "concrete alternative, and a one-sentence reason. Be encouraging and practical.",
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: summary }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: SWAPS_SCHEMA,
          temperature: 0.4,
        },
      }),
    });
  } catch (e) {
    throw new NutritionError("Couldn't reach the AI service. Check your connection and try again.");
  }
  if (!res.ok) {
    throw new NutritionError(`The AI service is unavailable (${res.status}). Please try again.`, res.status);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) throw new NutritionError("Gemini returned an empty response.");
  let parsed: { suggestions?: HealthySwap[] };
  try {
    parsed = JSON.parse(text) as { suggestions?: HealthySwap[] };
  } catch {
    throw new NutritionError("Could not parse suggestions from Gemini.");
  }
  return (parsed.suggestions ?? [])
    .map((s) => ({
      food: String(s.food ?? "").trim(),
      alternative: String(s.alternative ?? "").trim(),
      reason: String(s.reason ?? "").trim(),
    }))
    .filter((s) => s.food && s.alternative);
}

/** Convert an AI-identified item into a Food (not persisted to the foods table). */
export function nutritionItemToFood(item: NutritionItem): Food {
  return {
    id: `ai-${genId()}`,
    name: item.name,
    servingSize: item.servingSize,
    baseGrams: item.baseGrams,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fiber: item.fiber,
    sugar: item.sugar,
    sodium: item.sodium,
    isCustom: false,
  };
}
