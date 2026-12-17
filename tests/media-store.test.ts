import assert from "node:assert/strict";
import test from "node:test";
import { mediaObjectKey, supabaseProjectUrl } from "../src/lib/media-store";

test("a story photo is stored under the newscoot image bucket path", () => {
  assert.equal(mediaObjectKey("image/jpeg", "11111111-1111-1111-1111-111111111111"), "media/11111111-1111-1111-1111-111111111111.jpg");
  assert.equal(mediaObjectKey("image/png", "photo"), "media/photo.png");
  assert.equal(mediaObjectKey("image/avif", "photo"), "media/photo.avif");
  assert.equal(supabaseProjectUrl().startsWith("https://"), true);
  assert.equal(supabaseProjectUrl().endsWith(".supabase.co"), true);
});
