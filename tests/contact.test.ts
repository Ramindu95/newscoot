import assert from "node:assert/strict";
import test from "node:test";
import { contactSchema } from "../src/lib/contact";

const valid = { email: "reader@example.com", subject: "Correction", message: "There is a typo in your story." };

test("contact form accepts a normal message", () => {
  assert.ok(contactSchema.safeParse(valid).success);
});

test("contact form rejects bad email, short text, multi-line subjects and extra fields", () => {
  assert.ok(!contactSchema.safeParse({ ...valid, email: "nope" }).success);
  assert.ok(!contactSchema.safeParse({ ...valid, subject: "a" }).success);
  assert.ok(!contactSchema.safeParse({ ...valid, subject: "Hi\nBcc: x@y.com" }).success);
  assert.ok(!contactSchema.safeParse({ ...valid, message: "short" }).success);
  assert.ok(!contactSchema.safeParse({ ...valid, message: "x".repeat(5001) }).success);
  assert.ok(!contactSchema.safeParse({ ...valid, to: "someone@else.com" }).success);
});
