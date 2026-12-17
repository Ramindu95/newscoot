import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Not found", { status: 404 });

  try {
    const result = await query<{ mime_type: string; content: Buffer; filename: string }>(
      `SELECT m.mime_type, m.content, m.filename
       FROM media_assets m
       WHERE m.id = $1 AND EXISTS (
         SELECT 1 FROM stories s WHERE s.image_id = m.id AND s.status = 'published'
       )`,
      [id],
    );
    const asset = result.rows[0];
    if (!asset) return new Response("Not found", { status: 404 });
    const etag = `"${id}-${asset.content.byteLength}"`;
    const headers = {
      "Content-Type": asset.mime_type,
      "Content-Length": String(asset.content.byteLength),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(asset.filename)}`,
      "Cache-Control": "public, max-age=86400",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(asset.content), { headers });
  } catch (error) {
    console.error("Public media request failed", error);
    return new Response("Unable to load image", { status: 500 });
  }
}
