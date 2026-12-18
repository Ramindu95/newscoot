import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { storyInputSchema } from "@/lib/admin-validation";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";
import { prepareStoryTags } from "@/lib/story-tags";
import { publishNeedsSection } from "@/lib/taxonomy";
import { readTimeFromBlocks } from "@/lib/read-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusSchema = z.enum(["draft", "in_review", "published"]);

function slugify(value: string) {
  return value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function databaseError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return NextResponse.json({ error: "A story with that slug already exists." }, { status: 409 });
  if (code === "23503") return NextResponse.json({ error: "The selected section, author, or image does not exist." }, { status: 422 });
  const message = error instanceof Error ? error.message : "Unable to save story.";
  console.error("Admin story API failed", message);
  return NextResponse.json({
    error: message.includes("terminated") || message.includes("timeout") || message.includes("ECONN")
      ? "The database connection dropped while saving. Try Publish again."
      : "Unable to save story.",
  }, { status: 500 });
}

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const values: unknown[] = [];
  const filters: string[] = [];
  const status = url.searchParams.get("status");
  const section = url.searchParams.get("section");
  const search = url.searchParams.get("q")?.trim();
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100) || 100, 1), 200);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  if (status && statusSchema.safeParse(status).success) {
    values.push(status);
    filters.push(`s.status = $${values.length}`);
  }
  if (section) {
    values.push(section);
    filters.push(`s.section_slug = $${values.length}`);
  }
  if (search) {
    values.push(`%${search}%`);
    filters.push(`(s.title ILIKE $${values.length} OR s.dek ILIKE $${values.length})`);
  }
  values.push(limit, offset);

  try {
    const result = await query(
      `SELECT s.slug, s.title, s.dek, s.body, s.section_slug, sec.name AS section_name,
              s.author_slug, a.name AS author_name, s.published_at, s.updated_at,
              s.read_time, s.status, s.developing, s.tags, s.views, s.image_id,
              m.filename AS image_name, m.alt_text AS image_alt, m.credit AS image_credit,
              s.image_caption, s.ai_assisted, s.sources, s.live_updates, s.seo_title, s.seo_description, s.home_slot, s.created_at
       FROM stories s
       LEFT JOIN sections sec ON sec.slug = s.section_slug
       LEFT JOIN authors a ON a.slug = s.author_slug
            LEFT JOIN media_assets m ON m.id = s.image_id
       ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""}
       ORDER BY s.updated_at DESC, s.slug ASC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    return NextResponse.json({ stories: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = storyInputSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid story data.", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const preparedTags = await prepareStoryTags(parsed.data.tags);
    if (!preparedTags.ok) return NextResponse.json({ error: preparedTags.error }, { status: 400 });
    const story = { ...parsed.data, tags: preparedTags.tags, readTime: readTimeFromBlocks(parsed.data.body) };
    const sectionMessage = publishNeedsSection(story.status, story.sectionSlug);
    if (sectionMessage) return NextResponse.json({ error: sectionMessage }, { status: 422 });
    const slug = story.slug ?? slugify(story.title);
    if (!slug) return NextResponse.json({ error: "A valid slug could not be generated." }, { status: 400 });
    const publishedAt = story.status === "published" ? story.publishedAt ?? new Date().toISOString() : null;

    const result = await query(
      `INSERT INTO stories (
         slug, section_slug, author_slug, title, dek, body, published_at, read_time,
         status, developing, tags, image_id, image_caption, ai_assisted, sources, seo_title, seo_description, live_updates, home_slot
       ) VALUES (
         $1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17, $18::jsonb, $19
       ) RETURNING slug, title, status, section_slug, author_slug, created_at, updated_at`,
      [
        slug, story.sectionSlug, story.authorSlug, story.title, story.dek,
        JSON.stringify(story.body), publishedAt, story.readTime, story.status,
        story.developing, story.tags, story.imageId, story.imageCaption,
        story.aiAssisted, JSON.stringify(story.sources), story.seoTitle, story.seoDescription, JSON.stringify(story.liveUpdates), story.homeSlot,
      ],
    );
    await writeAdminAudit(auth.user.id, "create", "story", slug, { status: story.status });
    revalidatePublishedContent();
    return NextResponse.json({ story: result.rows[0] }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return databaseError(error);
  }
}
