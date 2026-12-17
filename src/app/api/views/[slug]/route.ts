import { recordStoryView } from "@/lib/public-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: RouteProps) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return new Response(null, { status: 404 });
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (source) {
    try {
      if (new URL(source).origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
    } catch {
      return new Response(null, { status: 403 });
    }
  }
  try {
    await recordStoryView(slug);
  } catch (error) {
    console.error("Story view count failed", error);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
