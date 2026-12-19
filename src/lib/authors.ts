import type { Author } from "./data";
import { SITE } from "./site";

export const EDITORIAL_DESK_SLUG = "editorial-desk";

export function parseExpertise(value: string | null | undefined) {
  return (value ?? "")
    .split(",")
    .map((topic) => topic.trim())
    .filter(Boolean)
    .slice(0, 12);
}

/** True for the placeholder bios the system writes, which should not be shown to readers. */
function isPlaceholderBio(author: Pick<Author, "name" | "bio">) {
  const bio = author.bio.trim();
  return !bio || bio === `${author.name} writes for newscoot.` || /^the dailykeeper editorial desk\.?$/i.test(bio);
}

export function authorProfile(author: Author) {
  const desk = author.slug === EDITORIAL_DESK_SLUG;
  const bio = !isPlaceholderBio(author)
    ? author.bio.trim()
    : desk
      ? `The ${SITE.name} Editorial Desk is the publication's in-house team of editors and writers. The desk researches, writes and fact-checks stories across news, business, technology, finance, sport and lifestyle, following our editorial policy.`
      : `${author.name} writes for ${SITE.name}.`;
  const role = author.role?.trim() || (desk ? "Editorial team" : "Contributor");
  const expertise = author.expertise?.length
    ? author.expertise
    : desk
      ? ["Breaking news", "Business", "Technology", "Finance", "Fact-checking"]
      : [];
  return { ...author, bio, role, expertise, url: `/author/${author.slug}` };
}

export type AuthorProfile = ReturnType<typeof authorProfile>;

export function authorPersonSchema(author: AuthorProfile, siteUrl: string) {
  return {
    "@type": author.slug === EDITORIAL_DESK_SLUG ? "Organization" : "Person",
    "@id": `${siteUrl}${author.url}#author`,
    name: author.name,
    url: `${siteUrl}${author.url}`,
    description: author.bio,
    ...(author.slug === EDITORIAL_DESK_SLUG ? {} : { jobTitle: author.role, worksFor: { "@id": `${siteUrl}/#organization` } }),
    ...(author.expertise.length ? { knowsAbout: author.expertise } : {}),
  };
}
