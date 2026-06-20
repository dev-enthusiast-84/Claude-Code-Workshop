import { NextResponse } from "next/server";
import { normalizeFood, validateFood } from "@calorie/core";
import { createFood, listFoods } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json(listFoods(auth.userId));
}

export async function POST(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = validateFood(body as Record<string, unknown>);
  if (!result.ok) {
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }

  const food = createFood(auth.userId, normalizeFood(body as Record<string, unknown>));
  return NextResponse.json(food, { status: 201 });
}
