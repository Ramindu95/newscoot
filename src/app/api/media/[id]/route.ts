import { query } from "@/lib/db";
import { mediaBytes } from "@/lib/media-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Not found", { status: 404 });

  try {
    const result = await query<{ mime_type: string; content: Buffer | null; filename: string; object_key: string | null }>(
      `SELECT m.mime_type, m.filename, m.object_key,
              CASE WHEN m.object_key IS NULL THEN m.content ELSE NULL END AS content
       FROM media_assets m
       WHERE m.id = $1 AND EXISTS (
         SELECT 1 FROM stories s
         WHERE s.status = 'published'
           AND (s.image_id = m.id
             OR s.body @> jsonb_build_array(jsonb_build_object('type', 'image', 'mediaId', m.id)))
       )`,
      [id],
    );
    const asset = result.rows[0];
    if (!asset) return new Response("Not found", { status: 404 });
    const etag = `"${id}-${asset.object_key ?? asset.content?.byteLength ?? 0}"`;
    const headers = {
      "Content-Type": asset.mime_type,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(asset.filename)}`,
      "Cache-Control": "public, max-age=86400",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
    const bytes = await mediaBytes(asset);
    if (!bytes) return new Response("Not found", { status: 404 });
    return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Length": String(bytes.byteLength) } });
  } catch (error) {
    console.error("Public media request failed", error);
    return new Response("Unable to load image", { status: 500 });
  }
}
