import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { listTagGroups, replaceTagGroup, tagGroupBySlug } from "@/lib/story-tags";
import { canonicalTags, tagSlug } from "@/lib/taxonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ slug: string }> };

const renameSchema = z.object({
  name: z.string().trim().min(1).max(80),
}).strict();

async function findGroup(slug: string) {
  return tagGroupBySlug(await listTagGroups(), slug);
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
  const parsed = renameSchema.safeParse(payload);
  const prepared = parsed.success ? canonicalTags([parsed.data.name], []) : null;
  if (!parsed.success || !prepared?.ok || prepared.tags.length !== 1) {
    return NextResponse.json({ error: "Enter a tag name that contains letters or numbers." }, { status: 400 });
  }

  const nextName = prepared.tags[0];
  const nextSlug = tagSlug(nextName);
  const groups = await listTagGroups();
  const group = tagGroupBySlug(groups, slug);
  if (!group) return NextResponse.json({ error: "Tag not found." }, { status: 404 });
  const collision = groups.find((item) => item.slug === nextSlug && item.slug !== group.slug);
  if (collision) {
    return NextResponse.json({ error: `That name is already used by the “${collision.name}” tag.` }, { status: 409 });
  }

  const updated = await replaceTagGroup(group, nextName);
  await writeAdminAudit(auth.user.id, "rename", "tag", nextSlug, { from: group.name, stories: updated });
  revalidatePublishedContent();
  return NextResponse.json({ tag: { slug: nextSlug, name: nextName, storyCount: group.storyCount } }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  const group = await findGroup(slug);
  if (!group) return NextResponse.json({ error: "Tag not found." }, { status: 404 });
  const updated = await replaceTagGroup(group, null);
  await writeAdminAudit(auth.user.id, "delete", "tag", group.slug, { name: group.name, stories: updated });
  revalidatePublishedContent();
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
