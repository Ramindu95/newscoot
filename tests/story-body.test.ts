import assert from "node:assert/strict";
import test from "node:test";
import { assignBodyImages, bodyImageSlots, parseStoryBody, updateBodyImageSlot } from "../src/lib/story-body";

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

*Image 3 — Publicly Usable:*
[Linen co-ord on a beach promenade.]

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
  assert.equal(media.caption, "Street style");
  const placeholder = body.find((block) => block.type === "image" && block.mediaId === 0);
  assert.ok(placeholder && placeholder.type === "image");
  assert.equal(placeholder.alt, "Linen co-ord on a beach promenade.");
  assert.equal(body.some((block) => block.type === "p" && /Publicly Usable|faux fur coat\.|\[\[media/i.test(block.text)), false);
});

test("placeholder body images can be filled from uploaded media ids", () => {
  const body = parseStoryBody(`*Image 1:* Coat\n\nParagraph\n\n*Image 2:* Linen`);
  const filled = assignBodyImages(body, [8, 9]);
  const images = filled.filter((block) => block.type === "image");
  assert.deepEqual(images.map((block) => block.type === "image" ? block.mediaId : 0), [8, 9]);
});

test("template markers drop placeholder alt, caption, and credit text", () => {
  const [image] = parseStoryBody(`*Image 4 — Publicly Usable:*\n[Snowy street]\n[[media:ID|Alt text for Image 4|Caption|Credit]]`);
  assert.ok(image && image.type === "image");
  assert.equal(image.mediaId, 0);
  assert.equal(image.alt, "Snowy street");
  assert.equal(image.caption, undefined);
  assert.equal(image.credit, undefined);
});

test("each image spot can be filled with an uploaded media id", () => {
  const raw = [
    "*1. Intro*",
    "Text",
    "",
    "*Image 2 — Publicly Usable:*",
    "[Coat on a rack]",
    "[[media:ID|Alt text for Image 2|Caption|Credit]]",
    "",
    "*Image 3 — Publicly Usable:*",
    "[Linen shirt]",
  ].join("\n");
  const slots = bodyImageSlots(raw);
  assert.deepEqual(slots.map((slot) => slot.label), ["Image 2", "Image 3"]);
  assert.equal(slots[0]?.mediaId, 0);
  assert.equal(slots[1]?.markerLine, -1);

  const withFirst = updateBodyImageSlot(raw, slots[0]!, { mediaId: 41, alt: "Wool coat", credit: "Pexels" });
  const withBoth = updateBodyImageSlot(withFirst, bodyImageSlots(withFirst)[1]!, { mediaId: 42, alt: "Linen | shirt" });
  assert.match(withBoth, /\[\[media:41\|Wool coat\|\|Pexels\]\]/);
  assert.match(withBoth, /\[\[media:42\|Linen\s+shirt\|\|\]\]/);

  const images = parseStoryBody(withBoth).filter((block) => block.type === "image");
  assert.deepEqual(images.map((block) => block.type === "image" ? block.mediaId : 0), [41, 42]);
});
