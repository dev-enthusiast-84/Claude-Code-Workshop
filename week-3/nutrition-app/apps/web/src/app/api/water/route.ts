import { NextResponse } from "next/server";
import { normalizeWaterMl } from "@calorie/core";
import { addWater, clearWater, getWater } from "@/lib/queries";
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
  return NextResponse.json({ total: getWater(auth.userId, date) });
}

export async function POST(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: { date?: string; ml?: number };
  try {
    body = (await request.json()) as { date?: string; ml?: number };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { date } = body;
  if (!date) {
    return NextResponse.json(
      { error: "Expected { date, ml }." },
      { status: 400 }
    );
  }

  const total = addWater(auth.userId, date, normalizeWaterMl(body.ml));
  return NextResponse.json({ total }, { status: 201 });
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
  clearWater(auth.userId, date);
  return NextResponse.json({ total: 0 });
}
