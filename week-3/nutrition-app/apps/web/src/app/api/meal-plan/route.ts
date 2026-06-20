import { NextResponse } from "next/server";
import type { AddMealPlanInput } from "@calorie/core";
import { addMealPlanEntry, clearMealPlan, getMealPlan } from "@/lib/queries";
import { requirePremium } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = requirePremium();
  if (auth.response) return auth.response;

  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing 'from' and 'to' query parameters." },
      { status: 400 }
    );
  }
  return NextResponse.json(getMealPlan(auth.userId, from, to));
}

export async function POST(request: Request) {
  const auth = requirePremium();
  if (auth.response) return auth.response;

  let body: Partial<AddMealPlanInput>;
  try {
    body = (await request.json()) as Partial<AddMealPlanInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { food, unit, amount, date } = body;
  if (!food || !unit || amount === undefined || !date) {
    return NextResponse.json(
      { error: "Expected { food, unit, amount, date }." },
      { status: 400 }
    );
  }

  const entry = addMealPlanEntry(auth.userId, { food, unit, amount, date });
  return NextResponse.json(entry, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = requirePremium();
  if (auth.response) return auth.response;

  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing 'from' and 'to' query parameters." },
      { status: 400 }
    );
  }
  clearMealPlan(auth.userId, from, to);
  return NextResponse.json({ ok: true });
}
