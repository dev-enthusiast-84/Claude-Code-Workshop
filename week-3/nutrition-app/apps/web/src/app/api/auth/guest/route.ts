import { NextResponse } from "next/server";
import { createGuestUser, toPublicUser } from "@/lib/auth-db";
import { setSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Create a fresh anonymous guest account, sign it in, and return the public
 * user. Guests get the free experience (quick-add + daily log); premium
 * features are gated server-side and entice an upgrade in the UI.
 */
export async function POST() {
  const user = createGuestUser();
  setSession(user.id);
  return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
}
