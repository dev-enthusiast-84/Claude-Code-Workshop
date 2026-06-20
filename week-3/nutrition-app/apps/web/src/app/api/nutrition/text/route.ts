import { NextResponse } from "next/server";
import { NutritionError, lookupNutritionByText } from "@calorie/core";
import { requirePremium } from "@/lib/requireUser";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Cap how much free text we forward to Gemini.
const MAX_DESCRIPTION_CHARS = 2000;

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "nutrition-text",
    limit: 20,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const auth = requirePremium();
  if (auth.response) return auth.response;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing GEMINI_API_KEY" },
      { status: 500 }
    );
  }

  let description: unknown;
  try {
    const body = (await request.json()) as { description?: unknown };
    description = body.description;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const text = String(description ?? "").trim();
  if (text.length > MAX_DESCRIPTION_CHARS) {
    return NextResponse.json(
      { error: `Description is too long (max ${MAX_DESCRIPTION_CHARS} characters).` },
      { status: 400 }
    );
  }

  try {
    const result = await lookupNutritionByText(apiKey, text);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof NutritionError) {
      return NextResponse.json(
        { error: e.message },
        { status: e.status ?? 502 }
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Nutrition lookup failed." },
      { status: 500 }
    );
  }
}
