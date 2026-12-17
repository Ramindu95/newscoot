import { slugify } from "@/lib/data";

export type TagGroup = {
  slug: string;
  name: string;
  names: string[];
  storyCount: number;
};

export function tagSlug(value: string) {
  return slugify(value);
}

export function normalizeTagName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function canonicalTags(input: string[], known: string[]): { ok: true; tags: string[] } | { ok: false; error: string } {
  const bySlug = new Map<string, string>();
  for (const name of known) {
    const clean = normalizeTagName(name);
    const slug = tagSlug(clean);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, clean);
  }

  const tags: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const name = normalizeTagName(raw);
    if (!name) continue;
    const slug = tagSlug(name);
    if (!slug) return { ok: false, error: `"${name}" is not a usable tag. Use letters or numbers.` };
    if (seen.has(slug)) continue;
    seen.add(slug);
    tags.push(bySlug.get(slug) ?? name);
    if (tags.length > 30) return { ok: false, error: "A story can have at most 30 tags." };
  }
  return { ok: true, tags };
}

export function groupStoryTags(rows: { storySlug: string; tag: string }[]): TagGroup[] {
  const groups = new Map<string, { slug: string; names: string[]; stories: Set<string>; counts: Map<string, number> }>();
  for (const row of rows) {
    const name = normalizeTagName(row.tag);
    const slug = tagSlug(name);
    if (!slug) continue;
    const group = groups.get(slug) ?? { slug, names: [], stories: new Set<string>(), counts: new Map<string, number>() };
    if (!group.names.includes(name)) group.names.push(name);
    group.counts.set(name, (group.counts.get(name) ?? 0) + 1);
    group.stories.add(row.storySlug);
    groups.set(slug, group);
  }

  return [...groups.values()].map((group) => {
    const name = [...group.counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    return { slug: group.slug, name, names: group.names, storyCount: group.stories.size };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export function publishNeedsSection(status: string, sectionSlug: string | null | undefined) {
  if (status === "published" && !sectionSlug) return "Choose a section before publishing.";
  return null;
}
