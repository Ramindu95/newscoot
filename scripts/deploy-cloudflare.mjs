import { spawnSync } from "node:child_process";
import { ensureHyperdriveLocal } from "./ensure-hyperdrive-local.mjs";

const prepare = spawnSync(process.execPath, ["scripts/prepare-cloudflare.mjs"], {
  stdio: "inherit",
  env: process.env,
});
if (prepare.status) process.exit(prepare.status ?? 1);

const { env } = ensureHyperdriveLocal();

const build = spawnSync("npx", ["opennextjs-cloudflare", "build"], {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});
if (build.status) process.exit(build.status ?? 1);

// OpenNext build can leave Hyperdrive bound without a local string for getPlatformProxy.
const prepared = ensureHyperdriveLocal();
spawnSync(process.execPath, ["scripts/prepare-cloudflare.mjs"], {
  stdio: "inherit",
  env: prepared.env,
});

const { env: deployEnv } = ensureHyperdriveLocal();
const deploy = spawnSync("npx", ["opennextjs-cloudflare", "deploy"], {
  stdio: "inherit",
  env: deployEnv,
  shell: process.platform === "win32",
});
process.exit(deploy.status ?? 1);
