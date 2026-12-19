import assert from "node:assert/strict";
import test from "node:test";
import { storyPatchSchema } from "../src/lib/admin-validation";
import { destinationAfterLogin } from "../src/lib/login-destination";
import { canonicalTags, groupStoryTags, publishNeedsSection } from "../src/lib/taxonomy";
import { commentAuthorName, commentBodyError, commentPermissions, isGuestToken, threadComments } from "../src/lib/comments";
import { arrangeHome } from "../src/lib/home";
import { articleDiscoverability, discoveryChecks, searchDescription, searchTitle } from "../src/lib/discoverability";
import { adsEnabledFromValue } from "../src/lib/site-settings";
import type { Story } from "../src/lib/data";
import { readTimeFromBlocks } from "../src/lib/read-time";
import { sectionAccent } from "../src/lib/sections";
import { authorProfile } from "../src/lib/authors";

test("a status-only edit does not refill empty story fields", () => {
  assert.deepEqual(storyPatchSchema.parse({ status: "published" }), { status: "published" });
});

test("reading time follows the length of the copy", () => {
  assert.equal(readTimeFromBlocks([]), "1 min read");
  assert.equal(readTimeFromBlocks([{ type: "p", text: "one ".repeat(450) }]), "2 min read");
  assert.equal(readTimeFromBlocks([{ type: "list", items: ["one two", "three four"] }]), "1 min read");
});

test("known sections keep theme colors and new sections get a stable color", () => {
  const color = (sectionAccent("culture") as { "--c"?: string } | undefined)?.["--c"] ?? "";
  assert.equal(sectionAccent("news"), undefined);
  assert.equal(sectionAccent("fashion"), undefined);
  assert.equal(color, (sectionAccent("culture") as { "--c"?: string })["--c"]);
  assert.match(color, /^#[0-9a-f]{6}$/);
});

test("comments can be anonymous and replies stay under the original comment", () => {
  assert.equal(commentAuthorName("  "), "Anonymous");
  assert.equal(commentAuthorName("Ada Lovelace"), "Ada Lovelace");
  assert.equal(commentBodyError("   "), "Write a comment before posting.");
  const threads = threadComments([
    { id: "1", parentId: null, authorName: "Ada", body: "Hello", createdAt: "", avatarUrl: null, anonymous: false, canEdit: false, canDelete: false, edited: false },
    { id: "2", parentId: "1", authorName: "Anonymous", body: "Reply", createdAt: "", avatarUrl: null, anonymous: true, canEdit: false, canDelete: false, edited: false },
  ]);
  assert.equal(threads.length, 1);
  assert.equal(threads[0]?.replies.length, 1);
  assert.equal(threads[0]?.replies[0]?.authorName, "Anonymous");
  const guest = "a".repeat(64);
  assert.deepEqual(commentPermissions({ userId: "4", guestKey: null, viewerId: "4", viewerGuestKey: null, admin: false }), { canEdit: true, canDelete: true });
  assert.deepEqual(commentPermissions({ userId: "9", guestKey: null, viewerId: "4", viewerGuestKey: null, admin: true }), { canEdit: false, canDelete: true });
  assert.deepEqual(commentPermissions({ userId: "9", guestKey: null, viewerId: "4", viewerGuestKey: null, admin: false }), { canEdit: false, canDelete: false });
  assert.deepEqual(commentPermissions({ userId: null, guestKey: guest, viewerId: null, viewerGuestKey: guest, admin: false }), { canEdit: true, canDelete: true });
  assert.deepEqual(commentPermissions({ userId: null, guestKey: guest, viewerId: "4", viewerGuestKey: "b".repeat(64), admin: false }), { canEdit: false, canDelete: false });
  assert.equal(isGuestToken("11111111-1111-4111-8111-111111111111"), true);
  assert.equal(isGuestToken("not-a-token"), false);
});

test("a story has one section and tags collapse to a single topic", () => {
  assert.equal(publishNeedsSection("published", null), "Choose a section before publishing.");
  assert.equal(publishNeedsSection("draft", null), null);
  assert.deepEqual(canonicalTags([" meta ", "Meta", "Markets"], ["Meta"]), { ok: true, tags: ["Meta", "Markets"] });
  assert.equal(canonicalTags(["!!!"], []).ok, false);
  const groups = groupStoryTags([
    { storySlug: "one", tag: "Meta" },
    { storySlug: "one", tag: "meta" },
    { storySlug: "two", tag: "meta" },
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.slug, "meta");
  assert.equal(groups[0]?.storyCount, 2);
});

test("staff accounts open the dashboard and readers stay on the site", () => {
  assert.equal(destinationAfterLogin("admin", "/news"), "/admin");
  assert.equal(destinationAfterLogin("editor", "/"), "/admin");
  assert.equal(destinationAfterLogin("reader", "/account"), "/account");
  assert.equal(destinationAfterLogin("reader", "https://example.com"), "/");
  assert.equal(destinationAfterLogin("reader", "/admin"), "/");
});

test("the homepage does not repeat the lead or the secondary stories in Latest", () => {
  const stories = ["a", "b", "c", "d", "e"].map((slug) => ({ slug }));
  const arranged = arrangeHome(stories, stories);
  assert.equal(arranged.lead?.slug, "a");
  assert.deepEqual(arranged.secondary.map((story) => story.slug), ["b", "c", "d"]);
  assert.deepEqual(arranged.latest.map((story) => story.slug), ["e"]);
  assert.deepEqual(arranged.today.map((story) => story.slug), ["b", "c", "d", "e"]);
});

test("a pinned homepage place overrides the automatic order", () => {
  const stories = [
    { slug: "new", homeSlot: "auto" as const },
    { slug: "feature", homeSlot: "lead" as const },
    { slug: "rail", homeSlot: "side" as const },
    { slug: "bulletin", homeSlot: "today" as const },
    { slug: "ranked", homeSlot: "most_read" as const },
    { slug: "older", homeSlot: "auto" as const },
  ];
  const arranged = arrangeHome(stories, stories);
  assert.equal(arranged.lead?.slug, "feature");
  assert.deepEqual(arranged.secondary.map((story) => story.slug), ["rail", "new", "older"]);
  assert.equal(arranged.today[0]?.slug, "bulletin");
  assert.equal(arranged.today.some((story) => story.slug === "ranked"), false);
  assert.deepEqual(arranged.latest.map((story) => story.slug), []);
  const ignored = arrangeHome(stories, stories, { respectSlots: false });
  assert.equal(ignored.lead?.slug, "new");
  assert.deepEqual(ignored.secondary.map((story) => story.slug), ["feature", "rail", "bulletin"]);
});

test("every story can be found from its headline, answer, author, and sources", () => {
  const story = {
    slug: "market-close",
    category: "business",
    categoryName: "Business",
    title: "What a rate decision means for your savings, in plain language",
    seoTitle: "What a rate decision means for savings",
    dek: "A short guide to how interest rate changes reach everyday accounts and loans.",
    seoDescription: "A rate decision changes what you earn on savings and what you pay on loans.",
    publishedAt: "2026-12-14T06:10:00.000Z",
    updatedAt: "2026-12-14T08:00:00.000Z",
    readTime: "5 min read",
    authorSlug: "editorial-desk",
    authorName: "Editorial Desk",
    tags: ["Rates"],
    views: 1,
    sources: [{ title: "Rate statement", publisher: "Central bank", url: "https://example.com/rates" }],
    body: [{ type: "p", text: "Banks pass rate changes on to savings accounts and loans." }],
  } satisfies Story;
  assert.equal(searchTitle(story), "What a rate decision means for savings");
  assert.equal(searchTitle({ ...story, seoTitle: undefined }), story.title);
  assert.equal(searchDescription({ ...story, seoDescription: "  " }), story.dek);
  const desk = authorProfile({ slug: "editorial-desk", name: "Editorial Desk", bio: "The dailykeeper editorial desk." });
  const graph = articleDiscoverability(story, desk, { name: "dailykeeper", url: "https://dailykeeper.test" });
  const article = graph.graph["@graph"][0] as { headline: string; alternativeHeadline: string; citation: { url: string }[]; speakable: { cssSelector: string[] } };
  assert.equal(graph.title, "What a rate decision means for savings");
  assert.equal(article.headline, story.title);
  assert.equal(article.alternativeHeadline, graph.title);
  assert.equal(article.citation[0]?.url, "https://example.com/rates");
  assert.deepEqual(article.speakable.cssSelector, ["h1", ".dek"]);
  assert.equal(graph.graph["@graph"][1] && (graph.graph["@graph"][1] as { "@type": string })["@type"], "BreadcrumbList");
  const checks = discoveryChecks({ title: story.title, dek: story.dek, tags: [], sources: [], hasImage: true, imageAlt: "" });
  assert.equal(checks.find((check) => check.id === "topics")?.ok, false);
  assert.equal(checks.find((check) => check.id === "sources")?.ok, false);
  assert.equal(checks.find((check) => check.id === "image")?.ok, false);
  assert.equal(checks.find((check) => check.id === "description")?.ok, true);
});

test("advertisement banners stay visible unless an admin hides them", () => {
  assert.equal(adsEnabledFromValue("true"), true);
  assert.equal(adsEnabledFromValue(undefined), true);
  assert.equal(adsEnabledFromValue("false"), false);
});
