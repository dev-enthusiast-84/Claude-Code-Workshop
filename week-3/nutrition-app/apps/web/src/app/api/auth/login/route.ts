import { NextResponse } from "next/server";
import { normalizeEmail } from "@calorie/core";
import { getUserByEmail, toPublicUser, verifyPassword } from "@/lib/auth-db";
import { setSession } from "@/lib/session";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "auth-login",
    limit: 10,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  const user = getUserByEmail(email);
  if (!user || !verifyPassword(user, password)) {
    return NextResponse.json(
      { error: "Incorrect email or password." },
      { status: 401 }
    );
  }

  if (!user.emailVerified) {
    return NextResponse.json(
      { needsVerification: true, email },
      { status: 403 }
    );
  }

  setSession(user.id);
  return NextResponse.json({ user: toPublicUser(user) });
}
