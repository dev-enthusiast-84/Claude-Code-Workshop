import { NextResponse } from "next/server";
import { buildHealthProfile, last7Days } from "@calorie/core";
import { getCalorieGoal, getEntriesInRange } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET the current user's weekly health profile (averages, macro split,
 * insights, top foods) built from the last 7 days of logged entries.
 */
export function GET() {
  const auth = requireUser();
  if (auth.response) return auth.response;

  const days = last7Days();
  const entries = getEntriesInRange(auth.userId, days[0], days[6]);
  const profile = buildHealthProfile(entries, getCalorieGoal(auth.userId));
  return NextResponse.json(profile);
}
