import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getAdminSession, isSameOriginRequest } from "@/lib/admin-auth";
import { commentBodyError, commentPermissions, isGuestToken } from "@/lib/comments";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };
type CommentOwner = { user_id: string | null; guest_key: string | null };

const editSchema = z.object({
  body: z.string().trim().min(1).max(2000),
}).strict();

function guestKeyFromRequest(request: Request) {
  const token = request.headers.get("x-comment-guest") ?? "";
  if (!isGuestToken(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

async function loadComment(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const existing = await query<CommentOwner>("SELECT user_id, guest_key FROM comments WHERE id = $1", [id]);
  return existing.rows[0] ?? null;
}

async function permissionsFor(request: Request, comment: CommentOwner) {
  const viewer = await getAdminSession();
  return commentPermissions({
    userId: comment.user_id,
    guestKey: comment.guest_key,
    viewerId: viewer?.id ?? null,
    viewerGuestKey: guestKeyFromRequest(request),
    admin: viewer?.role === "admin",
  });
}

export async function PATCH(request: Request, { params }: RouteProps) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await params;
  const comment = await loadComment(id);
  if (!comment) return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  const permissions = await permissionsFor(request, comment);
  if (!permissions.canEdit) return NextResponse.json({ error: "You can edit your own comments." }, { status: 403 });

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = editSchema.safeParse(rawBody);
  if (!parsed.success) return NextResponse.json({ error: "Check the comment and try again." }, { status: 400 });
  const bodyError = commentBodyError(parsed.data.body);
  if (bodyError) return NextResponse.json({ error: bodyError }, { status: 400 });

  await query("UPDATE comments SET body = $2, updated_at = now() WHERE id = $1", [id, parsed.data.body.trim()]);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, { params }: RouteProps) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { id } = await params;
  const comment = await loadComment(id);
  if (!comment) return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  const permissions = await permissionsFor(request, comment);
  if (!permissions.canDelete) return NextResponse.json({ error: "You can remove your own comments." }, { status: 403 });
  await query("DELETE FROM comments WHERE id = $1", [id]);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
