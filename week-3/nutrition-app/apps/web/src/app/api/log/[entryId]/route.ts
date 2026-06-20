import { NextResponse } from "next/server";
import type { UpdateEntryPatch } from "@calorie/core";
import { removeEntry, updateEntry } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { entryId: string } }
) {
  const auth = requireUser();
  if (auth.response) return auth.response;

  let body: UpdateEntryPatch;
  try {
    body = (await request.json()) as UpdateEntryPatch;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const entry = updateEntry(auth.userId, params.entryId, {
      unit: body.unit,
      amount: body.amount,
      category: body.category,
    });
    return NextResponse.json(entry);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { entryId: string } }
) {
  const auth = requireUser();
  if (auth.response) return auth.response;
  removeEntry(auth.userId, params.entryId);
  return NextResponse.json({ ok: true });
}
