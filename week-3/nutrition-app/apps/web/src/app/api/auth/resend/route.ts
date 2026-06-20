import { NextResponse } from "next/server";
import {
  generateVerificationCode,
  normalizeEmail,
  verificationExpiry,
} from "@calorie/core";
import { getUserByEmail, setVerificationCode } from "@/lib/auth-db";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "auth-resend",
    limit: 5,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  let body: { email?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = normalizeEmail(body.email ?? "");
  const user = getUserByEmail(email);

  // Always respond ok to avoid leaking which emails exist; only send if real
  // and still unverified.
  if (user && !user.emailVerified) {
    const code = generateVerificationCode();
    setVerificationCode(user.id, code, verificationExpiry());
    await sendVerificationEmail(email, code);
    const isDev = process.env.NODE_ENV !== "production";
    return NextResponse.json({ ok: true, ...(isDev ? { devCode: code } : {}) });
  }

  return NextResponse.json({ ok: true });
}
