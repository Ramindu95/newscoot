import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteProps = { params: Promise<{ id: string }> };
const patchSchema = z.object({ read: z.boolean() }).strict();

export async function PATCH(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid message id." }, { status: 400 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    const result = await query("UPDATE contact_messages SET is_read = $2 WHERE id = $1", [id, parsed.data.read]);
    if (!result.rowCount) return NextResponse.json({ error: "Message not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin message update failed", error);
    return NextResponse.json({ error: "Unable to update message." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid message id." }, { status: 400 });
  try {
    const result = await query("DELETE FROM contact_messages WHERE id = $1", [id]);
    if (!result.rowCount) return NextResponse.json({ error: "Message not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin message delete failed", error);
    return NextResponse.json({ error: "Unable to delete message." }, { status: 500 });
  }
}
