import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { revalidatePublishedContent } from "@/lib/content-cache";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const authorSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  name: z.string().trim().min(1).max(100),
  bio: z.string().trim().max(1_000).default(""),
}).strict();

function slugify(value: string) {
  return value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const result = await query("SELECT slug, name, bio FROM authors ORDER BY name");
  return NextResponse.json({ authors: result.rows }, { headers: { "Cache-Control": "no-store" } });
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
    const result = await query(
      `INSERT INTO authors (slug, name, bio) VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, bio = EXCLUDED.bio, updated_at = now()
       RETURNING slug, name, bio`,
      [slug, author.name, author.bio],
    );
    await writeAdminAudit(auth.user.id, "upsert", "author", slug, { name: author.name });
    revalidatePublishedContent();
    return NextResponse.json({ author: result.rows[0] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin author API failed", error);
    return NextResponse.json({ error: "Unable to save author." }, { status: 500 });
  }
}
