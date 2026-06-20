import { NextResponse } from "next/server";
import { removeMealPlanEntry } from "@/lib/queries";
import { requirePremium } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: { planId: string } }
) {
  const auth = requirePremium();
  if (auth.response) return auth.response;
  removeMealPlanEntry(auth.userId, params.planId);
  return NextResponse.json({ ok: true });
}
