import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// bio, role and expertise are optional: leaving them out keeps what is already saved,
// so saving a story with a byline never overwrites the author's profile.
const authorSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  name: z.string().trim().min(1).max(100),
  bio: z.string().trim().max(1_000).optional(),
  role: z.string().trim().max(120).optional(),
  expertise: z.string().trim().max(400).optional(),
}).strict();

function slugify(value: string) {
  return value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const selectAuthors = `SELECT a.slug, a.name, a.bio,
         COALESCE(to_jsonb(a) ->> 'role', '') AS role,
         COALESCE(to_jsonb(a) ->> 'expertise', '') AS expertise,
         (SELECT count(*)::int FROM stories s WHERE s.author_slug = a.slug) AS story_count
  FROM authors a`;

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const result = await query(`${selectAuthors} ORDER BY a.name`);
    return NextResponse.json({ authors: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin author list failed", error);
    return NextResponse.json({ error: "Unable to load authors." }, { status: 500 });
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
  const parsed = authorSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid author data.", issues: parsed.error.issues }, { status: 400 });
  const author = parsed.data;
  const slug = author.slug ?? slugify(author.name);
  if (!slug) return NextResponse.json({ error: "A valid author slug could not be generated." }, { status: 400 });

  try {
    await query(
      `INSERT INTO authors (slug, name, bio) VALUES ($1, $2, COALESCE($3, ''))
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, bio = COALESCE($3, authors.bio), updated_at = now()`,
      [slug, author.name, author.bio ?? null],
    );
    if (author.role !== undefined || author.expertise !== undefined) {
      try {
        await query(
          `UPDATE authors SET role = COALESCE($2, role), expertise = COALESCE($3, expertise), updated_at = now() WHERE slug = $1`,
          [slug, author.role ?? null, author.expertise ?? null],
        );
      } catch (error) {
        console.error("Author role/expertise update failed", error);
        return NextResponse.json({
          error: "Saved the name and biography, but role and expertise need the 014_author_profiles.sql migration.",
        }, { status: 500 });
      }
    }
    await writeAdminAudit(auth.user.id, "upsert", "author", slug, { name: author.name });
    revalidatePublishedContent();
    const result = await query(`${selectAuthors} WHERE a.slug = $1`, [slug]);
    return NextResponse.json({ author: result.rows[0] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin author API failed", error);
    return NextResponse.json({ error: "Unable to save author." }, { status: 500 });
  }
}
