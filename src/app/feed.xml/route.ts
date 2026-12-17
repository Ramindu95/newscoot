import { searchDescription } from "@/lib/discoverability";
import { getStories } from "@/lib/public-data";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const stories = await getStories();
  const items = stories
    .slice(0, 30)
    .map(
      (s) => `<item>
<title>${esc(s.title)}</title>
<link>${SITE.url}/article/${s.slug}</link>
<guid isPermaLink="true">${SITE.url}/article/${s.slug}</guid>
<pubDate>${new Date(s.publishedAt).toUTCString()}</pubDate>
<description>${esc(searchDescription(s))}</description>
</item>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${SITE.name}</title>
<link>${SITE.url}</link>
<description>News, sport, business and crypto.</description>
<language>en</language>
${items}
</channel></rss>`;

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
