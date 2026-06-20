import { NextResponse } from "next/server";
import {
  NutritionError,
  suggestHealthyAlternatives,
  type HealthProfile,
} from "@calorie/core";
import { requirePremium } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Turn a health profile (or a pre-built summary) into a concise prompt string. */
function buildSummary(body: Partial<HealthProfile> & { summary?: string }): string {
  if (typeof body.summary === "string" && body.summary.trim()) {
    return body.summary.trim();
  }
  const parts: string[] = [];
  if (typeof body.avgCalories === "number") {
    parts.push(`Average daily intake: ${body.avgCalories} kcal over ${body.daysLogged ?? 0} logged day(s).`);
  }
  if (body.macroSplit) {
    parts.push(
      `Macro split (by calories): ${body.macroSplit.protein}% protein, ${body.macroSplit.carbs}% carbs, ${body.macroSplit.fat}% fat.`
    );
  }
  if (typeof body.goalDelta === "number") {
    const dir = body.goalDelta > 0 ? "over" : "under";
    parts.push(`They are averaging ${Math.abs(body.goalDelta)} kcal ${dir} their daily goal.`);
  }
  if (body.topFoods && body.topFoods.length) {
    const foods = body.topFoods
      .map((f) => `${f.name} (logged ${f.count}x, ${f.calories} kcal)`)
      .join(", ");
    parts.push(`Most-logged foods: ${foods}.`);
  }
  if (!parts.length) {
    parts.push("A week of typical eating with no detailed breakdown available.");
  }
  return parts.join(" ");
}

/**
 * POST a health profile (or {summary}); returns AI-suggested healthier swaps.
 * Premium-only: guests get a 403, unauthenticated callers a 401.
 */
export async function POST(request: Request) {
  const auth = requirePremium();
  if (auth.response) return auth.response;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing GEMINI_API_KEY" },
      { status: 500 }
    );
  }

  let body: Partial<HealthProfile> & { summary?: string };
  try {
    body = (await request.json()) as Partial<HealthProfile> & { summary?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const suggestions = await suggestHealthyAlternatives(apiKey, buildSummary(body));
    return NextResponse.json({ suggestions });
  } catch (e) {
    // Match by name as well as instanceof: when @calorie/core is mocked in tests
    // the class identity can differ across module realms.
    if (e instanceof NutritionError || (e as Error)?.name === "NutritionError") {
      const status = (e as NutritionError).status ?? 502;
      return NextResponse.json({ error: (e as Error).message }, { status });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to suggest alternatives." },
      { status: 500 }
    );
  }
}
