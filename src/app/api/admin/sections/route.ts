import { NextResponse } from "next/server";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { sectionInputSchema } from "@/lib/admin-validation";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function slugify(value: string) {
  return value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function sectionDatabaseError(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return NextResponse.json({ error: "A section with that name or route already exists." }, { status: 409 });
  console.error("Admin section API failed", error);
  return NextResponse.json({ error: "Unable to save section." }, { status: 500 });
}

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const result = await query(
      `SELECT s.slug, s.name, s.sort_order, s.created_at, s.updated_at,
              count(st.slug)::integer AS story_count
       FROM sections s LEFT JOIN stories st ON st.section_slug = s.slug
       GROUP BY s.slug
       ORDER BY s.sort_order, s.name`,
    );
    return NextResponse.json({ sections: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sectionDatabaseError(error);
  }
}

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, true, "admin");
  if (!auth.ok) return auth.response;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = sectionInputSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid section data.", issues: parsed.error.issues }, { status: 400 });
  const section = parsed.data;
  const slug = section.slug ?? slugify(section.name);
  if (!slug) return NextResponse.json({ error: "A valid route key could not be generated." }, { status: 400 });

  try {
    const result = await query(
      `INSERT INTO sections (slug, name, sort_order) VALUES ($1, $2, $3)
       RETURNING slug, name, sort_order, created_at, updated_at`,
      [slug, section.name, section.sortOrder],
    );
    await writeAdminAudit(auth.user.id, "create", "section", slug, { name: section.name });
    revalidatePublishedContent();
    return NextResponse.json({ section: result.rows[0] }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sectionDatabaseError(error);
  }
}
