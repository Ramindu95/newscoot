// Seed fixtures and shared helpers. Runtime public reads live in public-data.ts.

import { CATEGORIES, type CategorySlug } from "@/lib/catalog";
import type { HomeSlot } from "@/lib/home";
export { CATEGORIES };
export type { CategorySlug };

export type FaqItem = { question: string; answer: string };

export type Block =
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "quote"; text: string; cite?: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "image"; mediaId: number; alt?: string; caption?: string; credit?: string }
  | { type: "table"; caption?: string; headers: string[]; rows: string[][] }
  | { type: "faq"; items: FaqItem[] };

export type Source = { title: string; publisher: string; url: string };

export type LiveUpdate = { at: string; text: string };

export type Author = { slug: string; name: string; bio: string; role?: string; expertise?: string[] };

export type Story = {
  slug: string;
  category: CategorySlug;
  categoryName?: string;
  title: string;
  dek: string;
  publishedAt: string; // ISO 8601
  updatedAt?: string;
  readTime: string;
  developing?: boolean;
  authorSlug: string;
  authorName?: string;
  tags: string[];
  views: number;
  imageUrl?: string;
  imageAlt?: string;
  imageCredit?: string;
  imageCaption?: string;
  aiAssisted?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  homeSlot?: HomeSlot;
  sources?: Source[];
  liveUpdates?: LiveUpdate[];
  body: Block[];
};

export type Section = { slug: string; name: string };

export const AUTHORS: Author[] = [
  {
    slug: "editorial-desk",
    name: "Editorial Desk",
    bio: "The newscoot editorial desk. Replace this with real author names and short bios; named authors help readers and ad networks trust the site.",
  },
];

const SAMPLE_BODY: Block[] = [
  { type: "p", text: "This is sample text so you can see the article layout. In production the article body comes from your CMS, written and edited by your team." },
  { type: "h2", text: "The key points" },
  { type: "p", text: "Short paragraphs, clear subheadings and plain language keep readers on the page. Each subheading also appears in the table of contents above." },
  { type: "list", items: ["Lead with what matters most", "Link every claim to a source", "Explain jargon the first time it appears"] },
  { type: "h2", text: "What to watch next" },
  { type: "p", text: "End with the practical takeaway: what readers should do, or what to look out for in the coming days." },
];

const STORIES: Story[] = [
  {
    slug: "meta-outage-what-it-means-for-businesses",
    category: "news",
    title: "Meta’s apps went dark for hours: what the outage means for businesses",
    dek: "Instagram, Facebook and WhatsApp were restored after a disruption of about three hours. Here is what happened and how to prepare for the next one.",
    publishedAt: "2026-12-14T09:40:00Z",
    updatedAt: "2026-12-15T04:00:00Z",
    readTime: "4 min read",
    developing: true,
    liveUpdates: [{
      at: "2026-12-15T04:00:00.000Z",
      text: "Services have been restored for most users. We are checking for further status updates.",
    }],
    authorSlug: "editorial-desk",
    tags: ["Meta", "WhatsApp", "Outage"],
    views: 18420,
    imageCaption: "Placeholder artwork. Replace with a licensed photo and add its credit here.",
    aiAssisted: true,
    sources: [
      {
        title: "Meta’s Instagram, Facebook, WhatsApp recover after outage hits thousands of users",
        publisher: "Dawn (via Channel News Asia)",
        url: "https://www.dawn.com/news/2051151/metas-instagram-facebook-whatsapp-recover-after-outage-hits-thousands-of-users",
      },
      {
        title: "Meta outage affecting Instagram, Facebook and WhatsApp resolved",
        publisher: "NBC Washington",
        url: "https://www.nbcwashington.com/news/national-international/meta-outage-instagram-facebook/4196053/",
      },
      {
        title: "Instagram, WhatsApp, and Facebook disrupted by a global Meta outage",
        publisher: "The Next Web",
        url: "https://thenextweb.com/news/meta-outage-down-worldwide",
      },
    ],
    body: [
      { type: "p", text: "Instagram, Facebook and WhatsApp became unavailable or unreliable for many users around the world in the early hours of 14 December (UTC). Meta’s advertising and business tools were affected too." },
      { type: "h2", text: "What happened" },
      { type: "p", text: "Outage trackers showed reports building up across several countries within a short window, and Meta’s own status page listed problems with its business products. Services were restored after roughly three to four hours." },
      { type: "h2", text: "What Meta has said" },
      { type: "p", text: "A company spokesperson said an internal technical issue caused the disruption and that it was not a cyberattack. At the time of writing, Meta had not published a detailed explanation of the cause." },
      { type: "h2", text: "What businesses should do" },
      { type: "list", items: [
        "Give customers a second way to reach you, such as email, SMS or a phone number.",
        "Keep a copy of your customer contacts, with their permission.",
        "Do not rely on one Meta app as a backup for another. They share infrastructure.",
        "After an outage, check queued messages and your ad settings.",
      ] },
      { type: "h2", text: "Staying safe" },
      { type: "p", text: "An outage alone is no reason to change your password. Turning on two-factor authentication is still a good idea, and you should ignore links that claim to fix your account, because scammers often use outages." },
    ],
  },
  {
    slug: "small-shops-second-channel",
    category: "business",
    title: "Why small shops are building a second way for customers to reach them",
    dek: "When one platform goes down, sales stop. A simple backup channel can keep orders flowing.",
    publishedAt: "2026-12-14T08:15:00Z",
    readTime: "4 min read",
    authorSlug: "editorial-desk",
    tags: ["Small business", "Meta"],
    views: 9210,
    body: SAMPLE_BODY,
  },
  {
    slug: "read-proof-of-reserves",
    category: "crypto",
    title: "How to read an exchange’s proof of reserves before you deposit",
    dek: "What the report shows, what it leaves out, and the questions worth asking first.",
    publishedAt: "2026-12-14T07:50:00Z",
    readTime: "6 min read",
    authorSlug: "editorial-desk",
    tags: ["Exchanges", "Security"],
    views: 12980,
    body: SAMPLE_BODY,
  },
  {
    slug: "weekend-fixtures-to-watch",
    category: "sport",
    title: "Five things to watch as the weekend fixtures kick off",
    dek: "Form, injuries and the matchups that could decide the table.",
    publishedAt: "2026-12-14T07:20:00Z",
    readTime: "3 min read",
    authorSlug: "editorial-desk",
    tags: ["Football", "Fixtures"],
    views: 7340,
    body: SAMPLE_BODY,
  },
  {
    slug: "creator-backup-plan",
    category: "blog",
    title: "A simple backup plan for creators who depend on one platform",
    dek: "Export your audience, own a mailing list and keep a plan B ready.",
    publishedAt: "2026-12-14T06:45:00Z",
    readTime: "4 min read",
    authorSlug: "editorial-desk",
    tags: ["Creators", "Meta"],
    views: 5120,
    body: SAMPLE_BODY,
  },
  {
    slug: "rate-decision-and-your-savings",
    category: "business",
    title: "What a rate decision means for your savings, in plain language",
    dek: "A short guide to how interest rate changes reach everyday accounts and loans.",
    publishedAt: "2026-12-14T06:10:00Z",
    readTime: "5 min read",
    authorSlug: "editorial-desk",
    tags: ["Interest rates", "Savings"],
    views: 8860,
    body: SAMPLE_BODY,
  },
  {
    slug: "stablecoins-explained",
    category: "crypto",
    title: "Stablecoins explained: what backs them and where the risk sits",
    dek: "Not all “stable” coins are built the same way. Here is how to tell them apart.",
    publishedAt: "2026-12-14T05:30:00Z",
    readTime: "7 min read",
    authorSlug: "editorial-desk",
    tags: ["Stablecoins", "Security"],
    views: 11050,
    body: SAMPLE_BODY,
  },
  {
    slug: "week-in-results",
    category: "sport",
    title: "Late goals and tight finishes: the week in results",
    dek: "The scorelines that mattered and what they changed.",
    publishedAt: "2026-12-14T05:00:00Z",
    readTime: "3 min read",
    authorSlug: "editorial-desk",
    tags: ["Football", "Results"],
    views: 4380,
    body: SAMPLE_BODY,
  },
];

export const SAMPLE_STORIES = STORIES;

/* ---------- helpers ---------- */

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isCategory(value: string): value is CategorySlug {
  return CATEGORIES.some((c) => c.slug === value);
}

export function categoryName(slug: CategorySlug): string {
  return CATEGORIES.find((c) => c.slug === slug)?.name ?? slug.split("-").map((part) => part[0]?.toUpperCase() + part.slice(1)).join(" ");
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function formatRelativeTime(iso: string): string {
  const elapsed = Math.max(0, Date.now() - new Date(iso).getTime());
  const hours = Math.floor(elapsed / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} d ago`;
}

export function authorInitials(name: string): string {
  return name.split(/[\s-]+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}
