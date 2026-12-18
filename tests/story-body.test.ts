import assert from "node:assert/strict";
import test from "node:test";
import { assignBodyImages, parseStoryBody } from "../src/lib/story-body";

test("long-form paste becomes headings, lists, tables, faq, and media markers", () => {
  const body = parseStoryBody(`
*1. Mid-December Fashion Is Weather Fashion*

Fashion in December is not one trend.

- Lead with weather
- Separate showpiece from wearable

*Image 2 — Publicly Usable:*
Woman in voluminous faux fur coat.

[[media:12|Faux fur coat|Street style|Editorial]]

Trend	Temperature	Where
Long wool coat	-6 to +14°C	London, Paris, Tokyo
Linen co-ord	28-35°C humid	Colombo, Galle

*Q: What is biggest fashion trend Dec 18 2026?*
*A: Weather-split coats north and linen in the tropics.*

*Q: Is faux fur ethical?*
*A: No animal fur, but microplastics remain a concern.*
`);

  assert.equal(body[0]?.type, "h2");
  assert.equal(body[0] && "text" in body[0] ? body[0].text : "", "Mid-December Fashion Is Weather Fashion");
  assert.equal(body.some((block) => block.type === "list"), true);
  assert.equal(body.some((block) => block.type === "table"), true);
  assert.equal(body.some((block) => block.type === "faq"), true);
  const media = body.find((block) => block.type === "image" && block.mediaId === 12);
  assert.ok(media && media.type === "image");
  assert.equal(media.alt, "Faux fur coat");
  const placeholder = body.find((block) => block.type === "image" && block.mediaId === 0);
  assert.ok(placeholder);
});

test("placeholder body images can be filled from uploaded media ids", () => {
  const body = parseStoryBody(`*Image 1:* Coat\n\nParagraph\n\n*Image 2:* Linen`);
  const filled = assignBodyImages(body, [8, 9]);
  const images = filled.filter((block) => block.type === "image");
  assert.deepEqual(images.map((block) => block.type === "image" ? block.mediaId : 0), [8, 9]);
});
