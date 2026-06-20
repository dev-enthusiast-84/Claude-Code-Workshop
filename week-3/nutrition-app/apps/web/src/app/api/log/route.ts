import { NextResponse } from "next/server";
import type { AddEntryInput, Food } from "@calorie/core";
import { normalizeFood, validateFood } from "@calorie/core";
import { addEntry, clearDay, getLog } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  const date = new URL(request.url).searchParams.get("date");
  if (!date) {
    return NextResponse.json(
      { error: "Missing 'date' query parameter." },
      { status: 400 }
    );
  }
  return NextResponse.json(getLog(auth.userId, date));
}

export async function POST(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: Partial<AddEntryInput>;
  try {
    body = (await request.json()) as Partial<AddEntryInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { food, unit, amount, date, category } = body;
  if (!food || !unit || amount === undefined || !date) {
    return NextResponse.json(
      { error: "Expected { food, unit, amount, date }." },
      { status: 400 }
    );
  }

  // Validate + normalize the nested food snapshot before persisting. The entry
  // stores an existing Food, so preserve its id/isCustom.
  const foodInput = food as Partial<Food>;
  const check = validateFood(foodInput);
  if (!check.ok) {
    return NextResponse.json(
      { error: "The entry's food is invalid." },
      { status: 400 }
    );
  }
  const normalizedFood: Food = {
    ...normalizeFood(foodInput),
    id: String(foodInput.id ?? ""),
    isCustom: Boolean(foodInput.isCustom),
  };

  const entry = addEntry(auth.userId, {
    food: normalizedFood,
    unit,
    amount,
    date,
    category,
  });
  return NextResponse.json(entry, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  const date = new URL(request.url).searchParams.get("date");
  if (!date) {
    return NextResponse.json(
      { error: "Missing 'date' query parameter." },
      { status: 400 }
    );
  }
  clearDay(auth.userId, date);
  return NextResponse.json({ ok: true });
}
