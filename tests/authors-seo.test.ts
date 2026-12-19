import assert from "node:assert/strict";
import test from "node:test";
import { authorPersonSchema, authorProfile, parseExpertise } from "../src/lib/authors";
import { sectionDescription } from "../src/lib/sections";

test("author profiles hide placeholder bios and fill in a role", () => {
  const desk = authorProfile({ slug: "editorial-desk", name: "Editorial Desk", bio: "The dailykeeper editorial desk." });
  assert.match(desk.bio, /in-house team/);
  assert.equal(desk.role, "Editorial team");
  assert.ok(desk.expertise.length > 0);

  const writer = authorProfile({ slug: "jane-doe", name: "Jane Doe", bio: "Jane Doe writes for newscoot." });
  assert.equal(writer.role, "Contributor");
  assert.deepEqual(writer.expertise, []);

  const real = authorProfile({ slug: "jane-doe", name: "Jane Doe", bio: "Ten years covering markets.", role: "Markets Reporter", expertise: ["Markets", "Crypto"] });
  assert.equal(real.bio, "Ten years covering markets.");
  assert.equal(real.role, "Markets Reporter");
  assert.equal(real.url, "/author/jane-doe");
});

test("author schema is a Person for writers and an Organization for the desk", () => {
  const writer = authorPersonSchema(authorProfile({ slug: "jane-doe", name: "Jane Doe", bio: "Bio.", role: "Reporter", expertise: ["Tech"] }), "https://x.test");
  assert.equal(writer["@type"], "Person");
  assert.equal(writer.url, "https://x.test/author/jane-doe");
  assert.deepEqual(writer.knowsAbout, ["Tech"]);
  const desk = authorPersonSchema(authorProfile({ slug: "editorial-desk", name: "Editorial Desk", bio: "" }), "https://x.test");
  assert.equal(desk["@type"], "Organization");
});

test("expertise text splits into trimmed topics", () => {
  assert.deepEqual(parseExpertise(" Markets, , Crypto ,Fintech"), ["Markets", "Crypto", "Fintech"]);
  assert.deepEqual(parseExpertise(null), []);
});

test("every section gets a unique description", () => {
  assert.notEqual(sectionDescription("news", "News"), sectionDescription("crypto", "Crypto"));
  assert.match(sectionDescription("pets", "Pets"), /pets stories/);
});
