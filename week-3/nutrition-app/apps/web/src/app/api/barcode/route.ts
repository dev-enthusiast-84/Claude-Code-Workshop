import { NextResponse } from "next/server";
import { NutritionError, lookupBarcode } from "@calorie/core";
import { requireUser } from "@/lib/requireUser";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = rateLimit(request, {
    name: "barcode",
    limit: 30,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const auth = requireUser();
  if (auth.response) return auth.response;

  const code = new URL(request.url).searchParams.get("code") ?? "";

  try {
    // Looked up server-side to avoid browser CORS with Open Food Facts.
    const item = await lookupBarcode(code);
    return NextResponse.json({ item });
  } catch (e) {
    if (e instanceof NutritionError) {
      return NextResponse.json(
        { error: e.message },
        { status: e.status ?? 502 }
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Barcode lookup failed." },
      { status: 500 }
    );
  }
}
