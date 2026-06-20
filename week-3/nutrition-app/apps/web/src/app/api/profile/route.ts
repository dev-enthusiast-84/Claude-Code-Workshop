import { NextResponse } from "next/server";
import type { ProfilePatch } from "@calorie/core";
import { getProfile, updateProfile } from "@/lib/auth-db";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET the current user's profile (units, body metrics, goal). */
export function GET() {
  const auth = requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ user: getProfile(auth.userId) });
}

/** PATCH a profile patch (goal / unitSystem / heightCm / weightKg). */
export async function PATCH(request: Request) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let patch: ProfilePatch;
  try {
    patch = (await request.json()) as ProfilePatch;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const user = updateProfile(auth.userId, patch);
  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  return NextResponse.json({ user });
}
