import type { MetadataRoute } from "next";
import { getAllTags, getAuthors, getPublicSections, getStories } from "@/lib/public-data";
import { STATIC_PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [stories, tags, sections, authors] = await Promise.all([getStories(), getAllTags(), getPublicSections(), getAuthors()]);
  return [
    { url: SITE.url, changeFrequency: "hourly", priority: 1 },
    ...sections.map((section) => ({ url: `${SITE.url}/${section.slug}`, changeFrequency: "hourly" as const, priority: 0.8 })),
    ...stories.map((s) => ({ url: `${SITE.url}/article/${s.slug}`, lastModified: s.updatedAt ?? s.publishedAt })),
    ...tags.map((t) => ({ url: `${SITE.url}/tag/${t.slug}`, changeFrequency: "daily" as const, priority: 0.4 })),
    ...authors
      .filter((author) => stories.some((story) => story.authorSlug === author.slug))
      .map((author) => ({ url: `${SITE.url}/author/${author.slug}`, priority: 0.3 })),
    ...Object.keys(STATIC_PAGES).map((p) => ({ url: `${SITE.url}/${p}`, priority: 0.2 })),
  ];
}
