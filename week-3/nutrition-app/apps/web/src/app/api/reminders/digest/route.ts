import { NextResponse } from "next/server";
import { buildHealthProfile, last7Days, today } from "@calorie/core";
import { getProfile } from "@/lib/auth-db";
import { buildDailyDigest, buildWeeklyDigest } from "@/lib/digest";
import { sendDigestEmail } from "@/lib/email";
import { getCalorieGoal, getEntriesInRange, getLog } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * On-demand reminder digest (Phase 1). Builds the requested digest from the
 * signed-in user's data and emails it. Scheduled delivery arrives in Phase 2.
 *
 * Body: { type: "daily" | "weekly" }.
 */
export async function POST(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let type: unknown;
  try {
    ({ type } = (await request.json()) as { type?: unknown });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (type !== "daily" && type !== "weekly") {
    return NextResponse.json(
      { error: 'Invalid digest type. Use "daily" or "weekly".' },
      { status: 400 }
    );
  }

  const user = getProfile(auth.userId);
  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const digest =
    type === "daily"
      ? buildDailyDigest(user, getLog(auth.userId, today()))
      : buildWeeklyDigest(
          user,
          buildHealthProfile(
            getEntriesInRange(auth.userId, last7Days()[0], today()),
            getCalorieGoal(auth.userId)
          )
        );

  await sendDigestEmail(user.email, digest.subject, digest.html);
  return NextResponse.json({ ok: true });
}
