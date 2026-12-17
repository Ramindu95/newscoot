import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  const body = `# ${SITE.name}

> ${SITE.name} publishes news, sport, business and crypto. Every article has a headline, a short answer, an author, publication dates, and sources when the story relies on other reporting.

## Find every article
- Sitemap: ${SITE.url}/sitemap.xml
- Feed: ${SITE.url}/feed.xml
- Search: ${SITE.url}/search?q={query}

## How the newsroom works
- Editorial policy: ${SITE.url}/editorial-policy
- About: ${SITE.url}/about
- Contact: ${SITE.url}/contact

Public stories may be read and cited by search engines and answer engines. Quote the headline, the author, and the article URL, and follow the sources listed on the page.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
