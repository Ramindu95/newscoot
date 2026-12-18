import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const configPath = new URL("../wrangler.json", import.meta.url);
const placeholderLocal = "postgresql://postgres:postgres@127.0.0.1:5432/postgres";

function resolveLocal() {
  return (
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE?.trim()
    || process.env.DATABASE_URL?.trim()
    || process.env.SUPABASE_DIRECT_URL?.trim()
    || placeholderLocal
  );
}

/**
 * OpenNext deploy calls getPlatformProxy, which requires a Hyperdrive local
 * connection string whenever the binding exists. Workers Builds often runs
 * deploy without our wrapper, so patch wrangler.json and force the env var.
 */
export function ensureHyperdriveLocal() {
  const local = resolveLocal();
  const env = {
    ...process.env,
    CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: local,
  };

  if (!existsSync(configPath)) return { local, env };

  const config = JSON.parse(readFileSync(configPath, "utf8"));
  if (Array.isArray(config.hyperdrive) && config.hyperdrive.length) {
    let changed = false;
    config.hyperdrive = config.hyperdrive.map((binding) => {
      if (binding.localConnectionString) return binding;
      changed = true;
      return { ...binding, localConnectionString: local };
    });
    if (changed) writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  }

  return { local, env };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  const { env } = ensureHyperdriveLocal();
  const args = process.argv.slice(2);
  if (!args.length) {
    console.log("Hyperdrive local connection string is ready.");
    process.exit(0);
  }

  const [command, ...commandArgs] = args;
  const result = spawnSync(command, commandArgs, {
    stdio: "inherit",
    env,
    shell: process.platform === "win32",
  });
  process.exit(result.status ?? 1);
}
