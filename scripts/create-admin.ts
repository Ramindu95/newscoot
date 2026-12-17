import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";
import { Pool } from "pg";
import { databaseConnectionString, databaseSsl } from "../src/lib/db";

loadEnvConfig(process.cwd());

const connectionString = process.env.DATABASE_URL;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const displayName = process.env.ADMIN_NAME?.trim() || "Editorial Desk";

if (!connectionString) throw new Error("DATABASE_URL is required.");
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Set a valid ADMIN_EMAIL in .env.local.");
if (!password || Buffer.byteLength(password, "utf8") < 12 || Buffer.byteLength(password, "utf8") > 72) {
  throw new Error("ADMIN_PASSWORD must be between 12 and 72 UTF-8 bytes.");
}
const databaseUrl = connectionString;

async function createAdmin(adminPassword: string) {
  const pool = new Pool({ connectionString: databaseConnectionString(databaseUrl), ssl: databaseSsl(databaseUrl), application_name: "newscoot-admin-bootstrap" });
  try {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const result = await pool.query(
      `INSERT INTO admin_users (email, display_name, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [email, displayName, passwordHash],
    );
    if (!result.rowCount) throw new Error("An admin with this email already exists. Use the password reset workflow once it is configured.");
    console.info(`Created admin account ${email}.`);
  } finally {
    await pool.end();
  }
}

createAdmin(password).catch((error: unknown) => {
  console.error("Admin bootstrap failed.", error);
  process.exitCode = 1;
});
