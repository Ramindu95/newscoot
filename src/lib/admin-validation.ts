import { z } from "zod";
import { HOME_SLOTS } from "@/lib/home";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const storyBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("h2"), text: z.string().trim().min(1).max(300) }),
  z.object({ type: z.literal("p"), text: z.string().trim().min(1).max(20_000) }),
  z.object({ type: z.literal("quote"), text: z.string().trim().min(1).max(5_000), cite: z.string().trim().max(300).optional() }),
  z.object({ type: z.literal("list"), items: z.array(z.string().trim().min(1).max(1_000)).min(1).max(100), ordered: z.boolean().optional() }),
  z.object({
    type: z.literal("image"),
    mediaId: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    alt: z.string().trim().max(500).optional(),
    caption: z.string().trim().max(500).optional(),
    credit: z.string().trim().max(250).optional(),
  }),
  z.object({
    type: z.literal("table"),
    caption: z.string().trim().max(300).optional(),
    headers: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
    rows: z.array(z.array(z.string().trim().max(1_000)).min(1).max(20)).min(1).max(100),
  }),
  z.object({
    type: z.literal("faq"),
    items: z.array(z.object({
      question: z.string().trim().min(1).max(500),
      answer: z.string().trim().min(1).max(5_000),
    })).min(1).max(50),
  }),
]);

const sourceSchema = z.object({
  title: z.string().trim().min(1).max(300),
  publisher: z.string().trim().min(1).max(160),
  url: z.string().url().max(2_000),
});

const liveUpdateSchema = z.object({
  at: z.string().datetime(),
  text: z.string().trim().min(1).max(1_000),
});

export const storyInputSchema = z.object({
  slug: z.string().trim().min(1).max(180).regex(slugPattern).optional(),
  title: z.string().trim().min(1).max(180),
  dek: z.string().trim().max(500).default(""),
  body: z.array(storyBlockSchema).max(800).default([]),
  sectionSlug: z.string().trim().regex(slugPattern).nullable().default(null),
  authorSlug: z.string().trim().regex(slugPattern).nullable().default("editorial-desk"),
  status: z.enum(["draft", "in_review", "published"]).default("draft"),
  publishedAt: z.string().datetime().nullable().optional(),
  readTime: z.string().trim().min(1).max(40).default("1 min read"),
  developing: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  imageId: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable().default(null),
  imageCaption: z.string().trim().max(500).nullable().default(null),
  aiAssisted: z.boolean().default(false),
  sources: z.array(sourceSchema).max(50).default([]),
  seoTitle: z.string().trim().max(110).nullable().default(null),
  seoDescription: z.string().trim().max(300).nullable().default(null),
  liveUpdates: z.array(liveUpdateSchema).max(50).default([]),
  homeSlot: z.enum(HOME_SLOTS).default("auto"),
});

export const storyPatchSchema = z.object({
  slug: z.string().trim().min(1).max(180).regex(slugPattern).optional(),
  title: z.string().trim().min(1).max(180).optional(),
  dek: z.string().trim().max(500).optional(),
  body: z.array(storyBlockSchema).max(800).optional(),
  sectionSlug: z.string().trim().regex(slugPattern).nullable().optional(),
  authorSlug: z.string().trim().regex(slugPattern).nullable().optional(),
  status: z.enum(["draft", "in_review", "published"]).optional(),
  publishedAt: z.string().datetime().nullable().optional(),
  readTime: z.string().trim().min(1).max(40).optional(),
  developing: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  imageId: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
  imageCaption: z.string().trim().max(500).nullable().optional(),
  aiAssisted: z.boolean().optional(),
  sources: z.array(sourceSchema).max(50).optional(),
  seoTitle: z.string().trim().max(110).nullable().optional(),
  seoDescription: z.string().trim().max(300).nullable().optional(),
  liveUpdates: z.array(liveUpdateSchema).max(50).optional(),
  homeSlot: z.enum(HOME_SLOTS).optional(),
}).strict();

export const sectionInputSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(slugPattern).optional(),
  name: z.string().trim().min(1).max(80),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export const sectionPatchSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(slugPattern).optional(),
  name: z.string().trim().min(1).max(80).optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
}).strict();

export type StoryInput = z.infer<typeof storyInputSchema>;
export type SectionInput = z.infer<typeof sectionInputSchema>;
