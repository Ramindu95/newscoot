import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-auth";
import { ALLOWED_MEDIA_MIME, MAX_MEDIA_BYTES, MediaInputError, storeMediaAsset } from "@/lib/media-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const importSchema = z.object({
  url: z.string().trim().url().max(2000),
  altText: z.string().max(500).optional(),
  credit: z.string().max(250).optional(),
  caption: z.string().max(500).optional(),
});

const blockedHost = /^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:)/i;

function filenameFrom(url: URL, mime: string) {
  const last = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "").replace(/[^\w.\- ]+/g, "").trim();
  if (last && /\.[a-z0-9]{3,4}$/i.test(last)) return last;
  return `${last || "imported-image"}.${mime.split("/")[1] ?? "img"}`;
}

export async function POST(request: Request) {
  const auth = await authorizeAdmin(request, true);
  if (!auth.ok) return auth.response;

  const parsed = importSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Paste a full image URL that starts with https://." }, { status: 400 });

  const url = new URL(parsed.data.url);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return NextResponse.json({ error: "Only http and https image URLs can be imported." }, { status: 400 });
  }
  if (blockedHost.test(url.hostname)) {
    return NextResponse.json({ error: "That address cannot be imported." }, { status: 400 });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9", "User-Agent": "newscoot-media-import/1.0" },
    });
  } catch {
    return NextResponse.json({ error: "Could not download that image. Check the URL, or upload the file instead." }, { status: 502 });
  }
  if (!response.ok) {
    return NextResponse.json({ error: `The image host answered ${response.status}. Use the direct image link, or upload the file instead.` }, { status: 502 });
  }

  const mime = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_MEDIA_MIME.has(mime)) {
    return NextResponse.json({ error: "That link is not a direct image. Open the image itself and copy its address (it usually ends in .jpg, .png, or .webp)." }, { status: 415 });
  }
  if (Number(response.headers.get("content-length") ?? 0) > MAX_MEDIA_BYTES) {
    return NextResponse.json({ error: "Image must be smaller than 10 MB." }, { status: 413 });
  }
  const content = Buffer.from(await response.arrayBuffer());

  try {
    const asset = await storeMediaAsset({
      userId: auth.user.id,
      filename: filenameFrom(url, mime),
      mime,
      content,
      altText: parsed.data.altText,
      credit: parsed.data.credit,
      caption: parsed.data.caption,
      source: url.toString(),
    });
    return NextResponse.json({ media: { ...asset, used_by_stories: 0 } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof MediaInputError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Admin media import failed", error);
    return NextResponse.json({ error: "Unable to store image." }, { status: 500 });
  }
}
