import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const configPath = new URL("../wrangler.json", import.meta.url);
const placeholder = "00000000000000000000000000000000";
const workersCi = process.env.WORKERS_CI === "1" || process.env.CF_PAGES === "1";

function runWrangler(args) {
  try {
    return execFileSync("npx", ["wrangler", ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const output = `${error.stdout ?? ""}\n${error.stderr ?? ""}`.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgresql://***");
    console.error(output.trim() || "Wrangler command failed.");
    process.exit(1);
  }
}

function configId(parsed) {
  const match = parsed.match(/[0-9a-f]{32}/i);
  return match?.[0];
}

function localConnectionString() {
  return (
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE?.trim()
    || process.env.DATABASE_URL?.trim()
    || process.env.SUPABASE_DIRECT_URL?.trim()
    || ""
  );
}

const config = JSON.parse(readFileSync(configPath, "utf8"));
const binding = config.hyperdrive?.find((item) => item.binding === "HYPERDRIVE");
let id = process.env.HYPERDRIVE_ID?.trim();
if (!id && binding?.id && binding.id !== placeholder) id = binding.id;

if (!id) {
  const directUrl = process.env.SUPABASE_DIRECT_URL?.trim();
  if (!directUrl) {
    if (config.hyperdrive) {
      delete config.hyperdrive;
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    }
    if (workersCi) {
      console.error(
        "Hyperdrive is required for Cloudflare. Set HYPERDRIVE_ID (or SUPABASE_DIRECT_URL) as a Workers Builds variable, then redeploy.",
      );
      process.exit(1);
    }
    console.log("Using the DATABASE_URL secret. Hyperdrive is not configured.");
    process.exit(0);
  }

  const listed = JSON.parse(runWrangler(["hyperdrive", "list", "--json"]));
  const configs = Array.isArray(listed) ? listed : listed.result ?? listed.hyperdrives ?? [];
  const existing = configs.find((item) => item.name === "newscoot" || item.name === "newscoot-db");
  if (existing?.id) {
    id = existing.id;
    console.log(`Using existing Hyperdrive ${id}.`);
  } else {
    const created = runWrangler(["hyperdrive", "create", "newscoot", `--connection-string=${directUrl}`]);
    id = configId(created);
    if (!id) {
      console.error("Hyperdrive was created, but its id was not found in the Wrangler output.");
      process.exit(1);
    }
    console.log(`Created Hyperdrive ${id}.`);
  }
}

// OpenNext deploy calls getPlatformProxy and requires a local string whenever Hyperdrive is bound.
// Production still uses the Hyperdrive id; this value is only for the build machine.
const local = localConnectionString()
  || (workersCi ? "postgresql://postgres:postgres@127.0.0.1:5432/postgres" : "");

const hyperdrive = { binding: "HYPERDRIVE", id };
if (local) hyperdrive.localConnectionString = local;
config.hyperdrive = [hyperdrive];
writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

if (local) {
  process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = local;
}

console.log("Cloudflare Hyperdrive binding is set.");
