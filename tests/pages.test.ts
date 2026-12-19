import assert from "node:assert/strict";
import test from "node:test";
import { markdownToBlocks } from "../src/lib/markdown-blocks";
import { STATIC_PAGES } from "../src/lib/pages";

test("policy markdown becomes headings, bullet and numbered lists, links, and hard-break lines", () => {
  const blocks = markdownToBlocks(`
**Effective Date: 1 January 2027**  
**Last Updated: 1 January 2027**

## 1. First

### 1.1 Sub

- one
- two

1. **Step:** a
2. **Next:** b

See https://example.com/page and [Terms](/terms).

---

Closing line.
`);
  assert.deepEqual(blocks.map((block) => block.type), ["p", "p", "h2", "p", "list", "list", "p", "p"]);
  assert.equal(blocks[3] && "text" in blocks[3] ? blocks[3].text : "", "**1.1 Sub**");
  const bullets = blocks[4];
  const steps = blocks[5];
  assert.ok(bullets?.type === "list" && !bullets.ordered && bullets.items.length === 2);
  assert.ok(steps?.type === "list" && steps.ordered === true && steps.items[0] === "**Step:** a");
  const para = blocks[6];
  assert.ok(para?.type === "p" && para.text.includes("[https://example.com/page](https://example.com/page)"));
});

test("the legal and about pages carry their full text", () => {
  for (const slug of ["about", "editorial-policy", "privacy", "terms"]) {
    const page = STATIC_PAGES[slug];
    assert.ok(page, slug);
    assert.ok(page.body.filter((block) => block.type === "h2").length >= 10, `${slug} has its sections`);
  }
  assert.equal(STATIC_PAGES.terms?.body.filter((block) => block.type === "h2").length, 25);
  assert.equal(STATIC_PAGES.privacy?.body.filter((block) => block.type === "h2").length, 27);
  assert.equal(STATIC_PAGES["editorial-policy"]?.body.filter((block) => block.type === "h2").length, 25);
});
