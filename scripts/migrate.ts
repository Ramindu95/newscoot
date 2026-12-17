import { loadEnvConfig } from "@next/env";
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "pg";
import { databaseConnectionString, databaseSsl } from "../src/lib/db";

loadEnvConfig(process.cwd());

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required. Configure it in .env.local before running migrations.");
}
const databaseUrl = connectionString;

async function runMigration() {
  const pool = new Pool({ connectionString: databaseConnectionString(databaseUrl), ssl: databaseSsl(databaseUrl), application_name: "newscoot-migrations" });
  const client = await pool.connect();
  let transactionOpen = false;
  let lockAcquired = false;

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await client.query("SELECT pg_advisory_lock(hashtext($1))", ["dailykeeper-schema"]);
    lockAcquired = true;

    const migrationsUrl = new URL("../database/migrations/", import.meta.url);
    const files = (await readdir(migrationsUrl)).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files) {
      const version = file.replace(/\.sql$/, "");
      const existing = await client.query("SELECT 1 FROM schema_migrations WHERE version = $1", [version]);
      if (existing.rowCount) {
        console.info(`Migration ${version} already applied.`);
        continue;
      }

      const migration = await readFile(new URL(file, migrationsUrl), "utf8");
      await client.query("BEGIN");
      transactionOpen = true;
      await client.query(migration);
      await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
      await client.query("COMMIT");
      transactionOpen = false;
      console.info(`Applied migration ${version}.`);
    }
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    if (lockAcquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", ["dailykeeper-schema"]);
    client.release();
    await pool.end();
  }
}

runMigration().catch((error: unknown) => {
  console.error("Database migration failed.", error);
  process.exitCode = 1;
});
