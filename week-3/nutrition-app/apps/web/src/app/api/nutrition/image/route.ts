import { NextResponse } from "next/server";
import { NutritionError, lookupNutritionByImage } from "@calorie/core";
import { requirePremium } from "@/lib/requireUser";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reject uploads larger than ~8 MB to bound server memory.
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  const limited = rateLimit(request, {
    name: "nutrition-image",
    limit: 10,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const auth = requirePremium();
  if (auth.response) return auth.response;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing GEMINI_API_KEY" },
      { status: 500 }
    );
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("image");
    if (value instanceof File) {
      file = value;
    }
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an 'image' file." },
      { status: 400 }
    );
  }

  if (!file) {
    return NextResponse.json(
      { error: "No image file provided." },
      { status: 400 }
    );
  }

  // Validate type and size BEFORE buffering the file into memory.
  if (!file.type || !file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Uploaded file must be an image." },
      { status: 400 }
    );
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Image is too large (max 8 MB)." },
      { status: 413 }
    );
  }

  try {
    const buf = await file.arrayBuffer();
    // Defensive: some platforms report size 0; re-check actual byte length.
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image is too large (max 8 MB)." },
        { status: 413 }
      );
    }
    const base64 = Buffer.from(buf).toString("base64");
    const result = await lookupNutritionByImage(
      apiKey,
      base64,
      file.type || "image/jpeg"
    );
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof NutritionError) {
      return NextResponse.json(
        { error: e.message },
        { status: e.status ?? 502 }
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Nutrition lookup failed." },
      { status: 500 }
    );
  }
}
