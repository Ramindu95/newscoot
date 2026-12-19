import "server-only";

import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { query } from "@/lib/db";
import { type Author, type Block, type LiveUpdate, type Source, type Story } from "@/lib/data";
import { parseExpertise } from "@/lib/authors";
import { groupStoryTags } from "@/lib/taxonomy";
import { isHomeSlot } from "@/lib/home";

type StoryRow = {
  slug: string;
  category: string | null;
  category_name: string | null;
  title: string;
  dek: string;
  body?: Block[];
  published_at: Date | string | null;
  updated_at: Date | string;
  read_time: string;
  developing: boolean;
  author_slug: string | null;
  author_name: string | null;
  tags: string[];
  views: number | string;
  image_id: number | string | null;
  image_alt: string | null;
  image_credit: string | null;
  image_caption: string | null;
  ai_assisted: boolean;
  seo_title: string | null;
  seo_description: string | null;
  home_slot: string | null;
  sources?: Source[];
  live_updates?: LiveUpdate[];
};

const listSelect = `SELECT s.slug, s.section_slug AS category, sec.name AS category_name,
                            s.title, s.dek, s.published_at, s.updated_at, s.read_time, s.developing,
                            s.author_slug, a.name AS author_name, s.tags, s.views, s.image_id,
                            m.alt_text AS image_alt, m.credit AS image_credit, s.image_caption,
                            s.ai_assisted, s.seo_title, s.seo_description, s.home_slot
                     FROM stories s
                     LEFT JOIN sections sec ON sec.slug = s.section_slug
                     LEFT JOIN authors a ON a.slug = s.author_slug
                     LEFT JOIN media_assets m ON m.id = s.image_id`;

const detailSelect = `SELECT s.slug, s.section_slug AS category, sec.name AS category_name,
                              s.title, s.dek, s.body, s.published_at, s.updated_at, s.read_time, s.developing,
                              s.author_slug, a.name AS author_name, s.tags, s.views, s.image_id,
                              m.alt_text AS image_alt, m.credit AS image_credit, s.image_caption,
                              s.ai_assisted, s.seo_title, s.seo_description, s.sources, s.live_updates, s.home_slot
                       FROM stories s
                       LEFT JOIN sections sec ON sec.slug = s.section_slug
                       LEFT JOIN authors a ON a.slug = s.author_slug
                       LEFT JOIN media_assets m ON m.id = s.image_id`;

/** Hyperdrive skips cache for queries that call now(), so Publish shows up immediately. */
const publishedOnly = "s.status = 'published' AND now() IS NOT NULL";

function toIso(value: Date | string | null): string {
  if (!value) return new Date(0).toISOString();
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapStory(row: StoryRow, includeBody: boolean): Story {
  return {
    slug: row.slug,
    category: row.category ?? "news",
    categoryName: row.category_name ?? undefined,
    title: row.title,
    dek: row.dek,
    body: includeBody ? row.body ?? [] : [],
    publishedAt: toIso(row.published_at),
    updatedAt: toIso(row.updated_at),
    readTime: row.read_time,
    developing: row.developing,
    authorSlug: row.author_slug ?? "editorial-desk",
    authorName: row.author_name ?? undefined,
    tags: row.tags ?? [],
    views: Number(row.views),
    imageUrl: row.image_id ? `/api/media/${row.image_id}` : undefined,
    imageAlt: row.image_alt ?? undefined,
    imageCredit: row.image_credit ?? undefined,
    imageCaption: row.image_caption ?? undefined,
    aiAssisted: row.ai_assisted,
    seoTitle: row.seo_title ?? undefined,
    seoDescription: row.seo_description ?? undefined,
    homeSlot: isHomeSlot(row.home_slot) ? row.home_slot : "auto",
    sources: includeBody ? row.sources ?? [] : [],
    liveUpdates: includeBody ? row.live_updates ?? [] : [],
  };
}

const loadStories = unstable_cache(
  async (category: string) => {
    const values: string[] = [];
    const categoryFilter = category ? (values.push(category), "AND s.section_slug = $1") : "";
    const result = await query<StoryRow>(
      `${listSelect} WHERE ${publishedOnly} ${categoryFilter}
       ORDER BY s.published_at DESC NULLS LAST, s.slug ASC`,
      values,
    );
    return result.rows.map((row) => mapStory(row, false));
  },
  ["published-stories"],
  { revalidate: 60, tags: ["stories"] },
);

export function getStories(category?: string): Promise<Story[]> {
  return loadStories(category ?? "");
}

const loadStory = unstable_cache(
  async (slug: string) => {
    const result = await query<StoryRow>(`${detailSelect} WHERE s.slug = $1 AND ${publishedOnly}`, [slug]);
    return result.rows[0] ? mapStory(result.rows[0], true) : null;
  },
  ["published-story"],
  { revalidate: 60, tags: ["stories"] },
);

export async function getStory(slug: string): Promise<Story | undefined> {
  return (await loadStory(slug)) ?? undefined;
}

export async function recordStoryView(slug: string) {
  const requestHeaders = await headers();
  const prefetch = requestHeaders.get("next-router-prefetch") || requestHeaders.get("purpose");
  if (prefetch) return;
  await query("UPDATE stories SET views = views + 1 WHERE slug = $1 AND status = 'published'", [slug]);
}

export async function getMostRead(limit = 5): Promise<Story[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 50);
  const result = await query<StoryRow>(
    `${listSelect} WHERE ${publishedOnly}
     ORDER BY CASE WHEN s.home_slot = 'most_read' THEN 0 ELSE 1 END,
              CASE WHEN s.home_slot = 'most_read' THEN s.published_at END DESC NULLS LAST,
              s.views DESC, s.published_at DESC NULLS LAST
     LIMIT $1`,
    [safeLimit],
  );
  return result.rows.map((row) => mapStory(row, false));
}

const loadDeveloping = unstable_cache(
  async () => {
    const result = await query<StoryRow>(
      `${listSelect} WHERE ${publishedOnly} AND s.developing = true
       ORDER BY s.updated_at DESC LIMIT 1`,
    );
    return result.rows[0] ? mapStory(result.rows[0], false) : null;
  },
  ["developing-story"],
  { revalidate: 60, tags: ["stories"] },
);

export async function getDevelopingStory(): Promise<Story | undefined> {
  return (await loadDeveloping()) ?? undefined;
}

const loadRelated = unstable_cache(
  async (slug: string, category: string, tags: string[], limit: number) => {
    const result = await query<StoryRow>(
      `${listSelect}
       WHERE ${publishedOnly}
         AND s.slug <> $1
         AND (s.section_slug = $2 OR s.tags && $3::text[])
       ORDER BY (
         (CASE WHEN s.section_slug = $2 THEN 2 ELSE 0 END)
         + COALESCE((SELECT count(*)::int FROM unnest(s.tags) tag WHERE tag = ANY($3::text[])), 0)
       ) DESC, s.published_at DESC NULLS LAST
       LIMIT $4`,
      [slug, category, tags, limit],
    );
    return result.rows.map((row) => mapStory(row, false));
  },
  ["related-stories"],
  { revalidate: 60, tags: ["stories"] },
);

export function getRelated(story: Pick<Story, "slug" | "category" | "tags">, limit = 3): Promise<Story[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 12);
  return loadRelated(story.slug, story.category, story.tags, safeLimit);
}

const loadAdjacent = unstable_cache(
  async (slug: string, category: string) => {
    const neighbors = await query<{ next_slug: string | null; prev_slug: string | null }>(
      `WITH ordered AS (
         SELECT slug,
                lag(slug) OVER (ORDER BY published_at DESC NULLS LAST, slug ASC) AS next_slug,
                lead(slug) OVER (ORDER BY published_at DESC NULLS LAST, slug ASC) AS prev_slug
         FROM stories
         WHERE status = 'published' AND section_slug = $1 AND now() IS NOT NULL
       )
       SELECT next_slug, prev_slug FROM ordered WHERE slug = $2`,
      [category, slug],
    );
    const nextSlug = neighbors.rows[0]?.next_slug;
    const prevSlug = neighbors.rows[0]?.prev_slug;
    const slugs = [nextSlug, prevSlug].filter((value): value is string => Boolean(value));
    if (!slugs.length) return { prev: null, next: null };
    const result = await query<StoryRow>(`${listSelect} WHERE s.slug = ANY($1::text[])`, [slugs]);
    const bySlug = new Map(result.rows.map((row) => [row.slug, mapStory(row, false)]));
    return { prev: prevSlug ? bySlug.get(prevSlug) ?? null : null, next: nextSlug ? bySlug.get(nextSlug) ?? null : null };
  },
  ["adjacent-stories"],
  { revalidate: 60, tags: ["stories"] },
);

export async function getAdjacent(story: Pick<Story, "slug" | "category">): Promise<{ prev?: Story; next?: Story }> {
  const adjacent = await loadAdjacent(story.slug, story.category);
  return { prev: adjacent.prev ?? undefined, next: adjacent.next ?? undefined };
}

const loadSections = unstable_cache(
  async () => {
    const result = await query<{ slug: string; name: string; story_count: number }>(
      `SELECT sec.slug, sec.name, count(s.slug)::int AS story_count
       FROM sections sec
       LEFT JOIN stories s ON s.section_slug = sec.slug AND ${publishedOnly}
       GROUP BY sec.slug, sec.name, sec.sort_order
       ORDER BY sec.sort_order, sec.name`,
    );
    return result.rows.map((row) => ({ slug: row.slug, name: row.name, storyCount: Number(row.story_count) }));
  },
  ["sections-with-counts"],
  { revalidate: 60, tags: ["sections", "stories"] },
);

export function getSections() {
  return loadSections();
}

/** Sections with at least one published story: the ones readers and search engines should see. */
export async function getPublicSections() {
  return (await loadSections()).filter((section) => section.storyCount > 0);
}

export async function getSection(slug: string) {
  return (await loadSections()).find((section) => section.slug === slug);
}

const loadTags = unstable_cache(
  async () => {
    const result = await query<{ story_slug: string; tag: string }>(
      `SELECT s.slug AS story_slug, tag
       FROM stories s CROSS JOIN LATERAL unnest(s.tags) AS tag
       WHERE ${publishedOnly}`,
    );
    return groupStoryTags(result.rows.map((row) => ({ storySlug: row.story_slug, tag: row.tag })));
  },
  ["tags"],
  { revalidate: 60, tags: ["stories"] },
);

export function getAllTags() {
  return loadTags();
}

export async function getStoriesByTag(tagSlug: string): Promise<{ name: string; stories: Story[] } | null> {
  const tags = await loadTags();
  const match = tags.find((tag) => tag.slug === tagSlug);
  if (!match) return null;
  const result = await query<StoryRow>(
    `${listSelect} WHERE ${publishedOnly} AND s.tags && $1::text[]
     ORDER BY s.published_at DESC NULLS LAST`,
    [match.names],
  );
  return { name: match.name, stories: result.rows.map((row) => mapStory(row, false)) };
}

const loadAuthors = unstable_cache(
  async () => {
    // to_jsonb keeps this working on databases that have not added the role/expertise columns yet.
    const result = await query<{ slug: string; name: string; bio: string; role: string | null; expertise: string | null }>(
      `SELECT slug, name, bio, to_jsonb(a) ->> 'role' AS role, to_jsonb(a) ->> 'expertise' AS expertise
       FROM authors a ORDER BY name`,
    );
    return result.rows.map((row): Author => ({
      slug: row.slug,
      name: row.name,
      bio: row.bio,
      role: row.role?.trim() || "",
      expertise: parseExpertise(row.expertise),
    }));
  },
  ["authors"],
  { revalidate: 60, tags: ["stories"] },
);

export function getAuthors() {
  return loadAuthors();
}

export async function getAuthor(slug: string): Promise<Author | undefined> {
  return (await loadAuthors()).find((author) => author.slug === slug);
}

export async function getStoriesByAuthor(slug: string): Promise<Story[]> {
  const result = await query<StoryRow>(
    `${listSelect} WHERE ${publishedOnly} AND s.author_slug = $1
     ORDER BY s.published_at DESC NULLS LAST`,
    [slug],
  );
  return result.rows.map((row) => mapStory(row, false));
}

export async function searchStories(searchText: string): Promise<Story[]> {
  const term = searchText.trim();
  if (!term) return [];
  try {
    const result = await query<StoryRow>(
      `${listSelect}
       WHERE ${publishedOnly} AND s.search_vector @@ websearch_to_tsquery('english', $1)
       ORDER BY ts_rank(s.search_vector, websearch_to_tsquery('english', $1)) DESC,
                s.published_at DESC NULLS LAST
       LIMIT 50`,
      [term],
    );
    return result.rows.map((row) => mapStory(row, false));
  } catch (error) {
    console.error("Story search failed", error);
    return [];
  }
}
