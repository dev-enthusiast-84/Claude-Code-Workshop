import { NextResponse } from "next/server";
import { getCalorieGoal, setCalorieGoal } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ goal: getCalorieGoal(auth.userId) });
}

export async function PUT(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: { goal?: unknown };
  try {
    body = (await request.json()) as { goal?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const goal = setCalorieGoal(auth.userId, Number(body.goal));
  return NextResponse.json({ goal });
}
