import { NextResponse } from "next/server";
import { UPGRADE_PROMPT, isGuest } from "@calorie/core";
import { getUserById } from "./auth-db";
import { getSessionUserId } from "./session";

/**
 * Resolve the authenticated user id from the session cookie for a data route.
 * Returns either `{ userId }` or `{ response }` (a ready-to-return 401). Routes
 * call this first and short-circuit on `response`.
 */
export function requireUser():
  | { userId: string; response?: undefined }
  | { userId?: undefined; response: NextResponse } {
  const userId = getSessionUserId();
  if (!userId) {
    return {
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { userId };
}

/**
 * Like requireUser(), but additionally rejects guest accounts with a 403 and
 * the upgrade prompt. Use on premium routes (AI lookup, meal planner).
 */
export function requirePremium():
  | { userId: string; response?: undefined }
  | { userId?: undefined; response: NextResponse } {
  const auth = requireUser();
  if (auth.response) return auth;

  const user = getUserById(auth.userId);
  if (!user || isGuest(user)) {
    return {
      response: NextResponse.json({ error: UPGRADE_PROMPT }, { status: 403 }),
    };
  }
  return { userId: auth.userId };
}
