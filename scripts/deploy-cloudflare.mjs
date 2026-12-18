import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const prepare = spawnSync(process.execPath, ["scripts/prepare-cloudflare.mjs"], { stdio: "inherit", env: process.env });
if (prepare.status) process.exit(prepare.status ?? 1);

const config = JSON.parse(readFileSync(new URL("../wrangler.json", import.meta.url), "utf8"));
const local = config.hyperdrive?.find((item) => item.binding === "HYPERDRIVE")?.localConnectionString
  || process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE
  || process.env.DATABASE_URL
  || process.env.SUPABASE_DIRECT_URL;

const env = { ...process.env };
if (local) env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = local;

const build = spawnSync("npx", ["opennextjs-cloudflare", "build"], { stdio: "inherit", env, shell: process.platform === "win32" });
if (build.status) process.exit(build.status ?? 1);

const deploy = spawnSync("npx", ["opennextjs-cloudflare", "deploy"], { stdio: "inherit", env, shell: process.platform === "win32" });
process.exit(deploy.status ?? 1);
