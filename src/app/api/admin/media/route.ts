import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { MAX_MEDIA_BYTES, MediaInputError, storeMediaAsset } from "@/lib/media-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxBytes = MAX_MEDIA_BYTES;

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100) || 100, 1), 200);
  try {
    const result = await query(
      `SELECT m.id, m.filename, m.mime_type, m.alt_text, m.credit, m.caption, m.created_at,
              count(s.slug)::integer AS used_by_stories
       FROM media_assets m
       LEFT JOIN stories s ON s.image_id = m.id
         OR s.body @> jsonb_build_array(jsonb_build_object('type', 'image', 'mediaId', m.id))
       GROUP BY m.id ORDER BY m.created_at DESC LIMIT $1`,
      [limit],
    );
    return NextResponse.json({ media: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin media list failed", error);
    return NextResponse.json({ error: "Unable to load media." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxBytes + 64_000) {
    return NextResponse.json({ error: "Image exceeds the 10 MB upload limit." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart image upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
  if (file.size > maxBytes) return NextResponse.json({ error: "Image must be smaller than 10 MB." }, { status: 413 });

  try {
    const asset = await storeMediaAsset({
      userId: auth.user.id,
      filename: file.name,
      mime: file.type,
      content: Buffer.from(await file.arrayBuffer()),
      altText: String(form.get("altText") ?? ""),
      credit: String(form.get("credit") ?? ""),
      caption: String(form.get("caption") ?? ""),
    });
    return NextResponse.json({ media: { ...asset, used_by_stories: 0 } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof MediaInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Admin media upload failed", error);
    return NextResponse.json({ error: "Unable to store image." }, { status: 500 });
  }
}
