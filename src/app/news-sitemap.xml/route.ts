import { getStories } from "@/lib/public-data";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

// Google News only reads articles published in the last two days, up to 1,000 of them.
const WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

export async function GET() {
  const cutoff = Date.now() - WINDOW_MS;
  const stories = (await getStories())
    .filter((story) => new Date(story.publishedAt).getTime() >= cutoff)
    .slice(0, 1000);
  const urls = stories
    .map((story) => `<url>
<loc>${SITE.url}/article/${story.slug}</loc>
<news:news>
<news:publication><news:name>${esc(SITE.name)}</news:name><news:language>en</news:language></news:publication>
<news:publication_date>${new Date(story.publishedAt).toISOString()}</news:publication_date>
<news:title>${esc(story.title)}</news:title>
</news:news>
</url>`)
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
