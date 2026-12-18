import { NextResponse } from "next/server";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { matchesImageSignature } from "@/lib/images";
import { deleteMediaObject, mediaObjectKey, mediaStorageConfigured, uploadMediaObject } from "@/lib/media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxBytes = 10 * 1024 * 1024;
const allowedMime = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100) || 100, 1), 200);
  try {
    const result = await query(
      `SELECT m.id, m.filename, m.mime_type, m.alt_text, m.credit, m.caption, m.created_at,
              count(s.slug)::integer AS used_by_stories
       FROM media_assets m LEFT JOIN stories s ON s.image_id = m.id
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
  if (!allowedMime.has(file.type)) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, GIF, or AVIF image." }, { status: 415 });
  if (file.size < 1 || file.size > maxBytes) return NextResponse.json({ error: "Image must be smaller than 10 MB." }, { status: 413 });
  const content = Buffer.from(await file.arrayBuffer());
  if (!matchesImageSignature(content, file.type)) {
    return NextResponse.json({ error: "The file contents do not match the image type." }, { status: 415 });
  }

  const altText = String(form.get("altText") ?? "").trim().slice(0, 500);
  const credit = String(form.get("credit") ?? "").trim().slice(0, 250);
  const caption = String(form.get("caption") ?? "").trim().slice(0, 500);
  const objectKey = (await mediaStorageConfigured()) ? mediaObjectKey(file.type) : null;
  try {
    if (objectKey) await uploadMediaObject(objectKey, content, file.type);
    const result = await query(
      `INSERT INTO media_assets (filename, mime_type, content, object_key, alt_text, credit, caption)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, filename, mime_type, alt_text, credit, caption, created_at`,
      [file.name.slice(0, 255), file.type, objectKey ? null : content, objectKey, altText, credit, caption],
    );
    const asset = result.rows[0];
    await writeAdminAudit(auth.user.id, "upload", "media", String(asset.id), { filename: asset.filename, mimeType: asset.mime_type, bytes: file.size });
    return NextResponse.json({ media: asset }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (objectKey) await deleteMediaObject(objectKey).catch(() => undefined);
    console.error("Admin media upload failed", error);
    return NextResponse.json({ error: "Unable to store image." }, { status: 500 });
  }
}
