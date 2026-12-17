import assert from "node:assert/strict";
import test from "node:test";
import { databaseClientConfig } from "../src/lib/db";

const pooler = "postgresql://postgres.ref:p@ss@aws-1-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require";

test("an at sign in the database password stays in the userinfo", () => {
  const config = databaseClientConfig(pooler, "node");
  assert.match(String(config.connectionString), /^postgresql:\/\/postgres\.ref:p%40ss@aws-1-eu-west-1\.pooler\.supabase\.com:5432\/postgres$/);
  assert.deepEqual(config.ssl, { rejectUnauthorized: false });
});

test("a worker connection asks for TLS without Node certificate options", () => {
  const config = databaseClientConfig(pooler, "worker");
  assert.equal(config.ssl, true);
  assert.equal(String(config.connectionString).includes("sslmode"), false);
});

test("a worker does not open TLS to Hyperdrive", () => {
  const config = databaseClientConfig("postgresql://user:secret@abc.hyperdrive.local:5432/postgres", "worker");
  assert.equal(config.ssl, undefined);
  assert.match(String(config.connectionString), /hyperdrive\.local/);
});
