import { NextResponse } from "next/server";
import { authorizeAccount, isSameOriginRequest } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { IMAGE_TYPES, matchesImageSignature } from "@/lib/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxBytes = 2 * 1024 * 1024;

export async function POST(request: Request) {
  const auth = await authorizeAccount(request, true);
  if (!auth.ok) return auth.response;
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > maxBytes + 64_000) {
    return NextResponse.json({ error: "Profile pictures must be smaller than 2 MB." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected an image upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
  if (!IMAGE_TYPES.includes(file.type as typeof IMAGE_TYPES[number])) {
    return NextResponse.json({ error: "Use a JPEG, PNG, WebP, GIF, or AVIF image." }, { status: 415 });
  }
  if (file.size < 1 || file.size > maxBytes) {
    return NextResponse.json({ error: "Profile pictures must be smaller than 2 MB." }, { status: 413 });
  }
  const content = Buffer.from(await file.arrayBuffer());
  if (!matchesImageSignature(content, file.type)) {
    return NextResponse.json({ error: "The file contents do not match the image type." }, { status: 415 });
  }

  await query("UPDATE admin_users SET avatar = $1, avatar_mime = $2, updated_at = now() WHERE id = $3", [content, file.type, auth.user.id]);
  return NextResponse.json({ avatarUrl: `/api/avatars/${auth.user.id}` }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = await authorizeAccount(request, true);
  if (!auth.ok) return auth.response;
  await query("UPDATE admin_users SET avatar = NULL, avatar_mime = NULL, updated_at = now() WHERE id = $1", [auth.user.id]);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
