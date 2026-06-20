import { NextResponse } from "next/server";
import { deleteRecipe } from "@/lib/queries";
import { requireUser } from "@/lib/requireUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = requireUser();
  if (auth.response) return auth.response;
  deleteRecipe(auth.userId, params.id);
  return NextResponse.json({ ok: true });
}
