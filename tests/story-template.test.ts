import assert from "node:assert/strict";
import test from "node:test";
import { parseStoryBody } from "../src/lib/story-body";
import { LONG_FORM_STORY_TEMPLATE } from "../src/lib/story-template";

test("default long-form template parses into headings, images, tables, and faq", () => {
  const body = parseStoryBody(LONG_FORM_STORY_TEMPLATE);
  const headings = body.filter((block) => block.type === "h2");
  const images = body.filter((block) => block.type === "image");
  const tables = body.filter((block) => block.type === "table");
  const faqs = body.filter((block) => block.type === "faq");

  assert.ok(headings.length >= 15, `expected 15+ headings, got ${headings.length}`);
  assert.ok(images.length >= 4, `expected 4+ image markers, got ${images.length}`);
  assert.ok(tables.length >= 3, `expected 3+ tables, got ${tables.length}`);
  assert.equal(faqs.length, 1);
  assert.ok(faqs[0] && faqs[0].type === "faq" && faqs[0].items.length >= 6);
});
