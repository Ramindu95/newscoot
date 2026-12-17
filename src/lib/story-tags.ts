import { query } from "@/lib/db";
import { canonicalTags, groupStoryTags, tagSlug, type TagGroup } from "@/lib/taxonomy";

export async function listTagGroups(publishedOnly = false) {
  const result = await query<{ story_slug: string; tag: string }>(
    `SELECT s.slug AS story_slug, tag
     FROM stories s
     CROSS JOIN LATERAL unnest(s.tags) AS tag
     ${publishedOnly ? "WHERE s.status = 'published'" : ""}`,
  );
  return groupStoryTags(result.rows.map((row) => ({ storySlug: row.story_slug, tag: row.tag })));
}

export async function prepareStoryTags(input: string[]) {
  const known = (await listTagGroups()).flatMap((tag) => tag.names);
  return canonicalTags(input, known);
}

export async function replaceTagGroup(group: TagGroup, nextName: string | null) {
  const rows = await query<{ slug: string; tags: string[] }>(
    "SELECT slug, tags FROM stories WHERE tags && $1::text[]",
    [group.names],
  );
  for (const row of rows.rows) {
    const tags = nextName
      ? row.tags.flatMap((tag) => group.names.includes(tag) ? [nextName] : [tag])
      : row.tags.filter((tag) => !group.names.includes(tag));
    const prepared = canonicalTags(tags, nextName ? [nextName] : []);
    await query("UPDATE stories SET tags = $2, updated_at = now() WHERE slug = $1", [row.slug, prepared.ok ? prepared.tags : tags]);
  }
  return rows.rowCount ?? rows.rows.length;
}

export function tagGroupBySlug(groups: TagGroup[], slug: string) {
  return groups.find((group) => group.slug === slug) ?? groups.find((group) => tagSlug(group.name) === slug);
}
