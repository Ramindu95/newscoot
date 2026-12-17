import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new NextResponse(null, { status: 404 });
  const result = await query<{ avatar: Buffer; avatar_mime: string }>(
    "SELECT avatar, avatar_mime FROM admin_users WHERE id = $1 AND avatar IS NOT NULL AND active = true",
    [id],
  );
  const row = result.rows[0];
  if (!row) return new NextResponse(null, { status: 404 });
  const etag = `"${id}-${row.avatar.length}"`;
  if (request.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304 });
  return new NextResponse(new Uint8Array(row.avatar), {
    headers: {
      "Content-Type": row.avatar_mime,
      "Cache-Control": "public, max-age=86400",
      ETag: etag,
    },
  });
}
