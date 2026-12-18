import assert from "node:assert/strict";
import test from "node:test";
import { parseInline, stripInlineFormat } from "../src/lib/inline-format";
import { parseStoryBody } from "../src/lib/story-body";

test("inline markers become bold, italic, underline, highlight, size, and link nodes", () => {
  const nodes = parseInline("A **bold** and _italic_ with ++under++, ==mark==, {{large:big}} and [docs](https://example.com).");
  const types = nodes.filter((node) => typeof node !== "string").map((node) => (typeof node === "string" ? "" : node.type));
  assert.deepEqual(types, ["bold", "italic", "underline", "highlight", "size", "link"]);
  assert.equal(stripInlineFormat("A **bold** and [docs](https://example.com)."), "A bold and docs.");
});

test("formatting can be nested", () => {
  const [link] = parseInline("[**Read** more](/article/coats)");
  assert.ok(link && typeof link !== "string" && link.type === "link");
  assert.equal(link.href, "/article/coats");
  assert.ok(typeof link.children[0] !== "string" && link.children[0]?.type === "bold");
});

test("unsafe links stay as plain text", () => {
  for (const text of ["[click](javascript:alert(1))", "[x](//evil.example)"]) {
    const nodes = parseInline(text);
    assert.ok(nodes.every((node) => typeof node === "string"));
    assert.equal(nodes.join(""), text);
  }
});

test("snake_case words and lone markers are not formatted", () => {
  assert.deepEqual(parseInline("file_name_here costs 2 * 3"), ["file_name_here costs 2 * 3"]);
});

test("bold at the start of a paragraph survives body parsing and sized text is not a table", () => {
  const body = parseStoryBody("**Key point:** wear layers.\n\n{{large:Big idea}} here\n{{small:fine print}} there\n\n*1. **Coats** first*");
  assert.equal(body[0]?.type, "p");
  assert.equal(body[0] && "text" in body[0] ? body[0].text : "", "**Key point:** wear layers.");
  assert.equal(body[1]?.type, "p");
  assert.equal(body[2]?.type, "h2");
  assert.equal(body[2] && "text" in body[2] ? body[2].text : "", "Coats first");
});
