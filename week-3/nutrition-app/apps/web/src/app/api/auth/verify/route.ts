import { NextResponse } from "next/server";
import { isVerificationExpired, normalizeEmail } from "@calorie/core";
import {
  getUserByEmail,
  getVerification,
  markEmailVerified,
  toPublicUser,
} from "@/lib/auth-db";
import { setSession } from "@/lib/session";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "auth-verify",
    limit: 10,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  let body: { email?: string; code?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = normalizeEmail(body.email ?? "");
  const code = (body.code ?? "").trim();
  if (!email || !code) {
    return NextResponse.json(
      { error: "Email and code are required." },
      { status: 400 }
    );
  }

  const user = getUserByEmail(email);
  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const verification = getVerification(user.id);
  if (!verification?.code || verification.code !== code) {
    return NextResponse.json(
      { error: "That code is incorrect." },
      { status: 400 }
    );
  }
  if (isVerificationExpired(verification.expiresAt)) {
    return NextResponse.json(
      { error: "That code has expired. Request a new one." },
      { status: 400 }
    );
  }

  markEmailVerified(user.id);
  setSession(user.id);
  return NextResponse.json({ user: toPublicUser({ ...user, emailVerified: true }) });
}
