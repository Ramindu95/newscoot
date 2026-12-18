import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { storyPatchSchema } from "@/lib/admin-validation";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";
import { prepareStoryTags } from "@/lib/story-tags";
import { publishNeedsSection } from "@/lib/taxonomy";
import { readTimeFromBlocks } from "@/lib/read-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ slug: string }> };
const columnMap: Record<string, string> = {
  slug: "slug",
  sectionSlug: "section_slug",
  authorSlug: "author_slug",
  title: "title",
  dek: "dek",
  body: "body",
  publishedAt: "published_at",
  readTime: "read_time",
  status: "status",
  developing: "developing",
  tags: "tags",
  imageId: "image_id",
  imageCaption: "image_caption",
  aiAssisted: "ai_assisted",
  sources: "sources",
  seoTitle: "seo_title",
  seoDescription: "seo_description",
  liveUpdates: "live_updates",
  homeSlot: "home_slot",
};
const jsonFields = new Set(["body", "sources", "liveUpdates"]);

function databaseError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return NextResponse.json({ error: "A story with that slug already exists." }, { status: 409 });
  if (code === "23503") return NextResponse.json({ error: "The selected section, author, or image does not exist." }, { status: 422 });
  const message = error instanceof Error ? error.message : "Unable to update story.";
  console.error("Admin story API failed", message);
  return NextResponse.json({
    error: message.includes("terminated") || message.includes("timeout") || message.includes("ECONN")
      ? "The database connection dropped while saving. Try Publish again."
      : "Unable to update story.",
  }, { status: 500 });
}

export async function GET(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const { slug } = await params;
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
       WHERE s.slug = $1`,
      [slug],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Story not found." }, { status: 404 });
    return NextResponse.json({ story: result.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { slug } = await params;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = storyPatchSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid story data.", issues: parsed.error.issues }, { status: 400 });
  const changes = parsed.data;
  if (changes.body) changes.readTime = readTimeFromBlocks(changes.body);
  if (!Object.keys(changes).length) return NextResponse.json({ error: "No changes supplied." }, { status: 400 });

  try {
    if (changes.tags) {
      const preparedTags = await prepareStoryTags(changes.tags);
      if (!preparedTags.ok) return NextResponse.json({ error: preparedTags.error }, { status: 400 });
      changes.tags = preparedTags.tags;
    }
    const existing = await query<{ published_at: Date | null; section_slug: string | null; status: string }>(
      "SELECT published_at, section_slug, status FROM stories WHERE slug = $1",
      [slug],
    );
    if (!existing.rows[0]) return NextResponse.json({ error: "Story not found." }, { status: 404 });
    const nextStatus = changes.status ?? existing.rows[0].status;
    const nextSection = changes.sectionSlug !== undefined ? changes.sectionSlug : existing.rows[0].section_slug;
    const sectionMessage = publishNeedsSection(nextStatus, nextSection);
    if (sectionMessage) return NextResponse.json({ error: sectionMessage }, { status: 422 });

    const values: unknown[] = [];
    const assignments: string[] = [];
    for (const [key, value] of Object.entries(changes)) {
      const column = columnMap[key];
      if (!column || key === "publishedAt" || key === "status") continue;
      values.push(jsonFields.has(key) ? JSON.stringify(value) : value);
      assignments.push(`${column} = $${values.length}${jsonFields.has(key) ? "::jsonb" : ""}`);
    }

    if (changes.status !== undefined) {
      values.push(changes.status);
      const statusParameter = `$${values.length}`;
      assignments.push(`status = ${statusParameter}`);
      if (changes.status === "published") {
        if (changes.publishedAt) {
          values.push(changes.publishedAt);
          assignments.push(`published_at = $${values.length}`);
        } else {
          assignments.push("published_at = COALESCE(published_at, now())");
        }
      } else {
        assignments.push("published_at = NULL");
      }
    } else if (changes.publishedAt !== undefined) {
      values.push(changes.publishedAt);
      assignments.push(`published_at = $${values.length}`);
    }

    assignments.push("updated_at = now()");
    values.push(slug);
    const result = await query(
      `UPDATE stories SET ${assignments.join(", ")} WHERE slug = $${values.length}
       RETURNING slug, title, status, section_slug, author_slug, published_at, updated_at`,
      values,
    );
    const updated = result.rows[0];
    await writeAdminAudit(auth.user.id, "update", "story", updated.slug, { changedFields: Object.keys(changes) });
    revalidatePublishedContent();
    return NextResponse.json({ story: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return databaseError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true, "admin");
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  try {
    const result = await query("DELETE FROM stories WHERE slug = $1 RETURNING slug", [slug]);
    if (!result.rowCount) return NextResponse.json({ error: "Story not found." }, { status: 404 });
    await writeAdminAudit(auth.user.id, "delete", "story", slug);
    revalidatePublishedContent();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return databaseError(error);
  }
}
