import { NextResponse } from "next/server";
import { getMacroSummary } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing 'from' or 'to' query parameter." },
      { status: 400 }
    );
  }
  const summary = getMacroSummary(auth.userId, from, to);
  return NextResponse.json({ summary });
}
