import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getAdminSession, isSameOriginRequest } from "@/lib/admin-auth";
import { commentAuthorName, commentBodyError, commentPermissions, isGuestToken, threadComments, type CommentRecord } from "@/lib/comments";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const commentSchema = z.object({
  storySlug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  body: z.string().trim().min(1).max(2000),
  parentId: z.coerce.number().int().positive().nullable().optional(),
  anonymous: z.boolean().optional(),
  authorName: z.string().trim().max(80).optional(),
  guestToken: z.string().trim().max(80).optional(),
  company: z.string().max(0).optional(),
}).strict();

type CommentRow = {
  id: string;
  parent_id: string | null;
  user_id: string | null;
  guest_key: string | null;
  author_name: string;
  body: string;
  created_at: Date;
  updated_at: Date | null;
  has_avatar: boolean;
};

function guestKeyFromToken(token: string | null | undefined) {
  if (!token || !isGuestToken(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

function guestKeyFromRequest(request: Request) {
  return guestKeyFromToken(request.headers.get("x-comment-guest"));
}

function toRecord(row: CommentRow, viewerId: string | null, viewerGuestKey: string | null, admin: boolean): CommentRecord {
  const permissions = commentPermissions({
    userId: row.user_id,
    guestKey: row.guest_key,
    viewerId,
    viewerGuestKey,
    admin,
  });
  return {
    id: row.id,
    parentId: row.parent_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at.toISOString(),
    avatarUrl: row.user_id && row.has_avatar ? `/api/avatars/${row.user_id}` : null,
    anonymous: !row.user_id,
    canEdit: permissions.canEdit,
    canDelete: permissions.canDelete,
    edited: row.updated_at !== null,
  };
}

export async function GET(request: Request) {
  const story = new URL(request.url).searchParams.get("story") ?? "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story)) {
    return NextResponse.json({ error: "Choose a story." }, { status: 400 });
  }
  const viewer = await getAdminSession();
  const admin = viewer?.role === "admin";
  const result = await query<CommentRow>(
    `SELECT c.id, c.parent_id, c.user_id, c.guest_key, c.author_name, c.body, c.created_at, c.updated_at,
            (u.avatar IS NOT NULL) AS has_avatar
     FROM comments c
     LEFT JOIN admin_users u ON u.id = c.user_id
     WHERE c.story_slug = $1
     ORDER BY c.created_at ASC, c.id ASC`,
    [story],
  );
  return NextResponse.json({
    comments: threadComments(result.rows.map((row) => toRecord(row, viewer?.id ?? null, guestKeyFromRequest(request), admin))),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = commentSchema.safeParse(rawBody);
  if (!parsed.success) return NextResponse.json({ error: "Check the comment and try again." }, { status: 400 });
  const bodyError = commentBodyError(parsed.data.body);
  if (bodyError) return NextResponse.json({ error: bodyError }, { status: 400 });

  const story = await query<{ status: string }>("SELECT status FROM stories WHERE slug = $1", [parsed.data.storySlug]);
  if (story.rows[0]?.status !== "published") {
    return NextResponse.json({ error: "Comments are open on published stories." }, { status: 404 });
  }

  let parentId: string | null = null;
  if (parsed.data.parentId) {
    const parent = await query<{ id: string; parent_id: string | null; story_slug: string }>(
      "SELECT id, parent_id, story_slug FROM comments WHERE id = $1",
      [parsed.data.parentId],
    );
    const row = parent.rows[0];
    if (!row || row.story_slug !== parsed.data.storySlug || row.parent_id) {
      return NextResponse.json({ error: "Reply to the original comment." }, { status: 400 });
    }
    parentId = row.id;
  }

  const viewer = await getAdminSession();
  const anonymous = !viewer || parsed.data.anonymous === true;
  const authorName = anonymous ? commentAuthorName(parsed.data.authorName) : viewer.name;
  const userId = anonymous ? null : viewer.id;
  const guestKey = anonymous ? guestKeyFromToken(parsed.data.guestToken) : null;

  const created = await query<{ id: string }>(
    `INSERT INTO comments (story_slug, parent_id, user_id, author_name, body, guest_key)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [parsed.data.storySlug, parentId, userId, authorName, parsed.data.body.trim(), guestKey],
  );
  return NextResponse.json({ id: created.rows[0].id }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
