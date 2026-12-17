import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAccount, getAdminSession } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const storySlug = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const saveSchema = z.object({ storySlug }).strict();
const noStore = { "Cache-Control": "no-store" };

type FavoriteRow = {
  slug: string;
  title: string;
  category: string | null;
  category_name: string | null;
  published_at: Date | null;
  author_name: string | null;
  image_id: string | null;
  image_alt: string | null;
};

function publishedAt(value: Date | null) {
  return value ? value.toISOString() : new Date(0).toISOString();
}

export async function GET(request: Request) {
  const story = new URL(request.url).searchParams.get("story");
  const user = await getAdminSession();
  if (story !== null) {
    if (!storySlug.safeParse(story).success) {
      return NextResponse.json({ error: "Choose a story." }, { status: 400 });
    }
    if (!user) return NextResponse.json({ saved: false }, { headers: noStore });
    const saved = await query("SELECT 1 FROM favorites WHERE user_id = $1 AND story_slug = $2", [user.id, story]);
    return NextResponse.json({ saved: saved.rows.length > 0 }, { headers: noStore });
  }

  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const result = await query<FavoriteRow>(
    `SELECT s.slug, s.title, s.section_slug AS category, sec.name AS category_name, s.published_at,
            a.name AS author_name, s.image_id::text, m.alt_text AS image_alt
     FROM favorites f
     JOIN stories s ON s.slug = f.story_slug
     LEFT JOIN sections sec ON sec.slug = s.section_slug
     LEFT JOIN authors a ON a.slug = s.author_slug
     LEFT JOIN media_assets m ON m.id = s.image_id
     WHERE f.user_id = $1 AND s.status = 'published'
     ORDER BY f.created_at DESC, s.slug ASC`,
    [user.id],
  );
  return NextResponse.json({
    stories: result.rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      category: row.category,
      categoryName: row.category_name,
      publishedAt: publishedAt(row.published_at),
      authorName: row.author_name,
      imageUrl: row.image_id ? `/api/media/${row.image_id}` : null,
      imageAlt: row.image_alt,
    })),
  }, { headers: noStore });
}

export async function POST(request: Request) {
  const auth = await authorizeAccount(request, true);
  if (!auth.ok) return auth.response;
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = saveSchema.safeParse(rawBody);
  if (!parsed.success) return NextResponse.json({ error: "Choose a story." }, { status: 400 });

  const story = await query<{ status: string }>("SELECT status FROM stories WHERE slug = $1", [parsed.data.storySlug]);
  if (story.rows[0]?.status !== "published") {
    return NextResponse.json({ error: "That story is not available." }, { status: 404 });
  }
  await query(
    `INSERT INTO favorites (user_id, story_slug) VALUES ($1, $2)
     ON CONFLICT (user_id, story_slug) DO NOTHING`,
    [auth.user.id, parsed.data.storySlug],
  );
  return NextResponse.json({ saved: true }, { headers: noStore });
}

export async function DELETE(request: Request) {
  const auth = await authorizeAccount(request, true);
  if (!auth.ok) return auth.response;
  const story = new URL(request.url).searchParams.get("story") ?? "";
  if (!storySlug.safeParse(story).success) {
    return NextResponse.json({ error: "Choose a story." }, { status: 400 });
  }
  await query("DELETE FROM favorites WHERE user_id = $1 AND story_slug = $2", [auth.user.id, story]);
  return NextResponse.json({ saved: false }, { headers: noStore });
}
