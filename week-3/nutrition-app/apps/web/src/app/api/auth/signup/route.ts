import { NextResponse } from "next/server";
import {
  checkSignup,
  generateVerificationCode,
  normalizeEmail,
  verificationExpiry,
} from "@calorie/core";
import { createUser, getUserByEmail, setVerificationCode } from "@/lib/auth-db";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "auth-signup",
    limit: 5,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  let body: { email?: string; password?: string; name?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const check = checkSignup(body);
  if (!check.ok) {
    return NextResponse.json({ errors: check.errors }, { status: 400 });
  }

  const email = normalizeEmail(body.email ?? "");
  if (getUserByEmail(email)) {
    return NextResponse.json(
      { error: "An account with that email already exists." },
      { status: 409 }
    );
  }

  const user = createUser({
    email,
    name: body.name?.trim() || undefined,
    password: body.password,
    provider: "email",
  });

  const code = generateVerificationCode();
  setVerificationCode(user.id, code, verificationExpiry());
  await sendVerificationEmail(email, code);

  const isDev = process.env.NODE_ENV !== "production";
  return NextResponse.json({
    ok: true,
    needsVerification: true,
    email,
    ...(isDev ? { devCode: code } : {}),
  });
}
