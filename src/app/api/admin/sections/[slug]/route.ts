import { NextResponse } from "next/server";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { sectionPatchSchema } from "@/lib/admin-validation";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ slug: string }> };
const columnMap: Record<string, string> = { slug: "slug", name: "name", sortOrder: "sort_order" };

function slugify(value: string) {
  return value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function sectionDatabaseError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return NextResponse.json({ error: "A section with that name or route already exists." }, { status: 409 });
  console.error("Admin section API failed", error);
  return NextResponse.json({ error: "Unable to update section." }, { status: 500 });
}

export async function GET(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  try {
    const result = await query(
      `SELECT s.slug, s.name, s.sort_order, s.created_at, s.updated_at,
              count(st.slug)::integer AS story_count
       FROM sections s LEFT JOIN stories st ON st.section_slug = s.slug
       WHERE s.slug = $1 GROUP BY s.slug`,
      [slug],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Section not found." }, { status: 404 });
    return NextResponse.json({ section: result.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sectionDatabaseError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true, "admin");
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = sectionPatchSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid section data.", issues: parsed.error.issues }, { status: 400 });
  const changes = parsed.data;
  if (!Object.keys(changes).length) return NextResponse.json({ error: "No changes supplied." }, { status: 400 });
  if (changes.name !== undefined && changes.slug === undefined) changes.slug = slugify(changes.name);

  const assignments: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(changes)) {
    const column = columnMap[key];
    if (!column) continue;
    values.push(value);
    assignments.push(`${column} = $${values.length}`);
  }
  assignments.push("updated_at = now()");
  values.push(slug);

  try {
    const result = await query(
      `UPDATE sections SET ${assignments.join(", ")} WHERE slug = $${values.length}
       RETURNING slug, name, sort_order, created_at, updated_at`,
      values,
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Section not found." }, { status: 404 });
    await writeAdminAudit(auth.user.id, "update", "section", result.rows[0].slug, { changedFields: Object.keys(changes) });
    revalidatePublishedContent();
    return NextResponse.json({ section: result.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sectionDatabaseError(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true, "admin");
  if (!auth.ok) return auth.response;
  const { slug } = await params;
  try {
    const result = await query("DELETE FROM sections WHERE slug = $1 RETURNING slug, name", [slug]);
    if (!result.rows[0]) return NextResponse.json({ error: "Section not found." }, { status: 404 });
    await writeAdminAudit(auth.user.id, "delete", "section", slug, { name: result.rows[0].name });
    revalidatePublishedContent();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sectionDatabaseError(error);
  }
}
