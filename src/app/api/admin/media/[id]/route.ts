import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { deleteMediaObject, mediaBytes } from "@/lib/media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteProps = { params: Promise<{ id: string }> };
const metadataSchema = z.object({
  altText: z.string().trim().max(500).optional(),
  credit: z.string().trim().max(250).optional(),
  caption: z.string().trim().max(500).optional(),
}).strict();

type MediaRow = {
  id: string;
  filename: string;
  mime_type: string;
  content: Buffer | null;
  object_key: string | null;
  alt_text: string;
  credit: string;
  caption: string;
};

export async function GET(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid media id." }, { status: 400 });

  try {
    const result = await query<MediaRow>(
      `SELECT id, filename, mime_type, object_key, alt_text, credit, caption,
              CASE WHEN object_key IS NULL THEN content ELSE NULL END AS content
       FROM media_assets WHERE id = $1`,
      [id],
    );
    const asset = result.rows[0];
    if (!asset) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    const bytes = await mediaBytes(asset);
    if (!bytes) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": asset.mime_type,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(asset.filename)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Admin media fetch failed", error);
    return NextResponse.json({ error: "Unable to load image." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid media id." }, { status: 400 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = metadataSchema.safeParse(payload);
  if (!parsed.success || !Object.keys(parsed.data ?? {}).length) {
    return NextResponse.json({ error: "Invalid image metadata." }, { status: 400 });
  }

  const columns: Record<keyof typeof parsed.data, string> = { altText: "alt_text", credit: "credit", caption: "caption" };
  const values: string[] = [];
  const assignments: string[] = [];
  for (const [key, value] of Object.entries(parsed.data)) {
    values.push(value as string);
    assignments.push(`${columns[key as keyof typeof columns]} = $${values.length}`);
  }
  values.push(id);

  try {
    const result = await query(
      `UPDATE media_assets SET ${assignments.join(", ")} WHERE id = $${values.length}
       RETURNING id, filename, mime_type, alt_text, credit, caption, created_at`,
      values,
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    await writeAdminAudit(auth.user.id, "update", "media", id, { changedFields: Object.keys(parsed.data) });
    return NextResponse.json({ media: result.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin media update failed", error);
    return NextResponse.json({ error: "Unable to update image metadata." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Invalid media id." }, { status: 400 });

  try {
    const result = await query<{ id: string; filename: string; object_key: string | null }>(
      "DELETE FROM media_assets WHERE id = $1 RETURNING id, filename, object_key",
      [id],
    );
    if (!result.rows[0]) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    if (result.rows[0].object_key) await deleteMediaObject(result.rows[0].object_key);
    await writeAdminAudit(auth.user.id, "delete", "media", id, { filename: result.rows[0].filename });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin media delete failed", error);
    return NextResponse.json({ error: "Unable to delete image." }, { status: 500 });
  }
}
