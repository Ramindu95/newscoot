import type { Block, Source, Story } from "@/lib/data";
import { authorPersonSchema, type AuthorProfile } from "@/lib/authors";
import { stripInlineFormat } from "@/lib/inline-format";

export type DiscoveryCheck = {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
};

type DiscoveryFields = {
  title: string;
  seoTitle?: string | null;
  dek?: string | null;
  seoDescription?: string | null;
  tags?: string[];
  sources?: Source[];
  hasImage?: boolean;
  imageAlt?: string | null;
};

type SiteIdentity = { name: string; url: string; contactEmail?: string };

const filled = (value: string | null | undefined) => value?.trim() || "";

export function searchTitle(story: Pick<Story, "title" | "seoTitle">) {
  return filled(story.seoTitle) || story.title.trim();
}

export function searchDescription(story: Pick<Story, "dek" | "seoDescription">) {
  return filled(story.seoDescription) || filled(story.dek);
}

export function articlePlainText(body: Block[]) {
  return stripInlineFormat(body.map((block) => {
    if (block.type === "list") return block.items.join(" ");
    if (block.type === "faq") return block.items.map((item) => `${item.question} ${item.answer}`).join(" ");
    if (block.type === "table") {
      return [block.caption ?? "", ...block.headers, ...block.rows.flat()].filter(Boolean).join(" ");
    }
    if (block.type === "image") {
      return [block.alt ?? "", block.caption ?? "", block.credit ?? ""].filter(Boolean).join(" ");
    }
    return block.text;
  }).join("\n\n")).trim();
}

function wordCount(text: string) {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

function absoluteUrl(siteUrl: string, path: string) {
  return path.startsWith("http") ? path : `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function discoveryChecks(input: DiscoveryFields): DiscoveryCheck[] {
  const title = filled(input.seoTitle) || input.title.trim();
  const description = filled(input.seoDescription) || filled(input.dek);
  const topics = input.tags?.filter((tag) => tag.trim()) ?? [];
  const sources = (input.sources ?? []).filter((source) => source.title.trim() && source.publisher.trim() && source.url.trim());
  const titleDetail = !title
    ? "Add a headline"
    : title.length > 70
      ? `${title.length} characters. Search usually shows about 70.`
      : `${title.length} characters`;
  return [
    { id: "title", label: "Search title", ok: title.length >= 8, detail: titleDetail },
    {
      id: "description",
      label: "Direct answer",
      ok: description.length >= 40 && description.length <= 170,
      detail: description ? `${description.length} characters` : "Write a standfirst or a search description",
    },
    {
      id: "image",
      label: "Photo",
      ok: Boolean(input.hasImage && filled(input.imageAlt)),
      detail: !input.hasImage ? "Add a photo" : filled(input.imageAlt) ? "Photo has a description" : "Describe the photo",
    },
    {
      id: "topics",
      label: "Topics",
      ok: topics.length > 0,
      detail: topics.length ? `${topics.length} ${topics.length === 1 ? "topic" : "topics"}` : "Add at least one topic",
    },
    {
      id: "sources",
      label: "Sources",
      ok: sources.length > 0,
      detail: sources.length ? `${sources.length} linked ${sources.length === 1 ? "source" : "sources"}` : "Link the reporting this story relies on",
    },
  ];
}

export function articleDiscoverability(
  story: Story,
  author: AuthorProfile | null | undefined,
  site: SiteIdentity,
) {
  const url = `${site.url}/article/${story.slug}`;
  const title = searchTitle(story);
  const description = searchDescription(story);
  const body = articlePlainText(story.body);
  const words = wordCount(body);
  const section = story.categoryName || story.category;
  const authorName = author?.name ?? story.authorName ?? site.name;
  const image = story.imageUrl ? absoluteUrl(site.url, story.imageUrl) : "";
  const citations = (story.sources ?? [])
    .filter((source) => source.url.trim())
    .map((source) => ({
      "@type": "CreativeWork",
      headline: source.title,
      url: source.url,
      publisher: { "@type": "Organization", name: source.publisher },
    }));

  const article: Record<string, unknown> = {
    "@type": "NewsArticle",
    "@id": `${url}#article`,
    headline: story.title,
    description,
    inLanguage: "en",
    isAccessibleForFree: true,
    datePublished: story.publishedAt,
    dateModified: story.updatedAt ?? story.publishedAt,
    articleSection: section,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    author: author ? authorPersonSchema(author, site.url) : { "@type": "Organization", name: authorName },
    publisher: { "@id": `${site.url}/#organization` },
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", ".dek"] },
  };
  if (title !== story.title) article.alternativeHeadline = title;
  if (body) article.articleBody = body;
  if (words) article.wordCount = words;
  if (story.tags.length) article.keywords = story.tags.join(", ");
  if (image) {
    article.image = [{
      "@type": "ImageObject",
      url: image,
      ...(story.imageCaption ? { caption: story.imageCaption } : {}),
      ...(story.imageCredit ? { creditText: story.imageCredit } : {}),
    }];
  }
  if (citations.length) article.citation = citations;

  return {
    title,
    description,
    url,
    graph: {
      "@context": "https://schema.org",
      "@graph": [
        article,
        {
          "@type": "BreadcrumbList",
          "@id": `${url}#breadcrumbs`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: site.url },
            { "@type": "ListItem", position: 2, name: section, item: `${site.url}/${story.category}` },
            { "@type": "ListItem", position: 3, name: story.title, item: url },
          ],
        },
      ],
    },
  };
}

export function siteDiscoverability(site: SiteIdentity) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsMediaOrganization",
        "@id": `${site.url}/#organization`,
        name: site.name,
        url: site.url,
        logo: { "@type": "ImageObject", url: `${site.url}/favicon.svg` },
        publishingPrinciples: `${site.url}/editorial-policy`,
        ethicsPolicy: `${site.url}/editorial-policy`,
        correctionsPolicy: `${site.url}/editorial-policy`,
        verificationFactCheckingPolicy: `${site.url}/editorial-policy`,
        ...(site.contactEmail ? {
          email: site.contactEmail,
          contactPoint: { "@type": "ContactPoint", contactType: "editorial", email: site.contactEmail, url: `${site.url}/contact` },
        } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.name,
        url: site.url,
        publisher: { "@id": `${site.url}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: `${site.url}/search?q={search_term_string}` },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}
