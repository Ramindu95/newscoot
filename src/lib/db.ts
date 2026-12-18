import { Client, Pool, type ClientConfig, type QueryResult, type QueryResultRow } from "pg";
import "pg-cloudflare";

type HyperdriveBinding = {
  connectionString?: string;
  host?: string;
  user?: string;
  password?: string;
  port?: number | string;
  database?: string;
};
type WorkerEnv = { HYPERDRIVE?: HyperdriveBinding; DATABASE_URL?: string };

const globalForDatabase = globalThis as typeof globalThis & {
  newscootPool?: Pool;
  newscootPoolUrl?: string;
};

function supabaseConnection(connectionString: string) {
  return connectionString.includes("supabase.co") || connectionString.includes("supabase.com");
}

function encodeDatabasePassword(connectionString: string): string {
  const schemeMatch = connectionString.match(/^(postgres(?:ql)?:\/\/)([\s\S]+)$/i);
  if (!schemeMatch) return connectionString;
  const rest = schemeMatch[2];
  const at = rest.lastIndexOf("@");
  if (at <= 0) return connectionString;
  const userInfo = rest.slice(0, at);
  const colon = userInfo.indexOf(":");
  if (colon < 0) return connectionString;
  const user = userInfo.slice(0, colon);
  const password = userInfo.slice(colon + 1);
  let decoded = password;
  try {
    decoded = decodeURIComponent(password);
  } catch {
    decoded = password;
  }
  return `${schemeMatch[1]}${user}:${encodeURIComponent(decoded)}@${rest.slice(at + 1)}`;
}

export function databaseConnectionString(connectionString: string): string {
  const normalized = encodeDatabasePassword(connectionString.trim());
  if (!supabaseConnection(normalized)) return normalized;
  if (/[?&]sslmode=/.test(normalized)) {
    return normalized.replace(/([?&])sslmode=[^&]*/g, "$1sslmode=no-verify");
  }
  const joiner = normalized.includes("?") ? "&" : "?";
  return `${normalized}${joiner}sslmode=no-verify`;
}

export function databaseSsl(connectionString: string): { rejectUnauthorized: false } | undefined {
  return supabaseConnection(connectionString) ? { rejectUnauthorized: false } : undefined;
}

function stripSslMode(connectionString: string) {
  return connectionString
    .replace(/([?&])sslmode=[^&]*/g, "$1")
    .replace(/([?&])uselibpqcompat=[^&]*/g, "$1")
    .replace(/\?&/g, "?")
    .replace(/[?&]$/g, "");
}

function hyperdriveConnection(connectionString: string) {
  return connectionString.includes("hyperdrive.local");
}

export function databaseClientConfig(connectionString: string, runtime: "node" | "worker"): ClientConfig {
  const normalized = databaseConnectionString(connectionString);
  const connection = stripSslMode(normalized);
  if (hyperdriveConnection(connection)) return { connectionString: connection };
  if (runtime === "worker") {
    return { connectionString: connection, ssl: supabaseConnection(normalized) ? true : undefined };
  }
  return { connectionString: connection, ssl: databaseSsl(normalized) };
}

function onCloudflareWorkers() {
  return globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

function hyperdriveClientConfig(binding: HyperdriveBinding): ClientConfig | undefined {
  if (binding.host && binding.user && binding.password && binding.database) {
    return {
      host: binding.host,
      user: binding.user,
      password: binding.password,
      port: Number(binding.port ?? 5432),
      database: binding.database,
    };
  }
  if (binding.connectionString) {
    return { connectionString: stripSslMode(binding.connectionString.trim()) };
  }
  return undefined;
}

async function workerClientConfig(): Promise<ClientConfig> {
  if (!onCloudflareWorkers()) {
    return databaseClientConfig(requireDatabaseUrl(process.env.DATABASE_URL), "node");
  }
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const bindings = env as WorkerEnv;
    const hyperdrive = bindings.HYPERDRIVE ? hyperdriveClientConfig(bindings.HYPERDRIVE) : undefined;
    if (hyperdrive) return hyperdrive;
    const fallback = bindings.DATABASE_URL || process.env.DATABASE_URL;
    if (!fallback) {
      throw new Error("HYPERDRIVE is not bound. Set HYPERDRIVE_ID in Workers Builds and redeploy.");
    }
    console.error("HYPERDRIVE binding missing; falling back to DATABASE_URL will usually fail on Workers.");
    return databaseClientConfig(fallback, "worker");
  } catch (error) {
    if (error instanceof Error && error.message.includes("HYPERDRIVE")) throw error;
    console.error("Cloudflare database binding was not available", error instanceof Error ? error.message : "unknown error");
    return databaseClientConfig(requireDatabaseUrl(process.env.DATABASE_URL), "worker");
  }
}

function requireDatabaseUrl(connectionString: string | undefined): string {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required. Copy .env.example to .env.local and set the Supabase session pooler URL.");
  }
  return connectionString;
}

const workerTlsPatched = Symbol.for("newscoot.pg.startTls");

async function limitWorkerTlsOptions() {
  if (!onCloudflareWorkers()) return;
  const sockets = (await import("pg-cloudflare")) as {
    CloudflareSocket?: {
      prototype: {
        startTls: (this: unknown, options?: { expectedServerHostname?: string }) => void;
      } & Record<symbol, boolean | undefined>;
    };
  };
  const prototype = sockets.CloudflareSocket?.prototype;
  if (!prototype || prototype[workerTlsPatched]) return;
  const startTls = prototype.startTls;
  prototype.startTls = function (options) {
    const record = options as { servername?: unknown; host?: unknown } | undefined;
    const hostname = typeof record?.servername === "string" ? record.servername : typeof record?.host === "string" ? record.host : undefined;
    return startTls.call(this, hostname ? { expectedServerHostname: hostname } : {});
  };
  prototype[workerTlsPatched] = true;
}

function getPool(connectionString: string): Pool {
  if (!globalForDatabase.newscootPool || globalForDatabase.newscootPoolUrl !== connectionString) {
    void globalForDatabase.newscootPool?.end().catch(() => undefined);
    globalForDatabase.newscootPoolUrl = connectionString;
    globalForDatabase.newscootPool = new Pool({
      ...databaseClientConfig(connectionString, "node"),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      application_name: "newscoot",
    });
    globalForDatabase.newscootPool.on("error", (error) => {
      console.error("Unexpected PostgreSQL pool error", error.message);
    });
  }
  return globalForDatabase.newscootPool;
}

function retryableDatabaseError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /terminated|ECONN|timeout|Timed out|Connection reset|closed/i.test(message);
}

async function queryWithClient<Row extends QueryResultRow>(
  config: ClientConfig,
  text: string,
  values: readonly unknown[],
): Promise<QueryResult<Row>> {
  await limitWorkerTlsOptions();
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const client = new Client(config);
    try {
      await client.connect();
      return await client.query<Row>(text, [...values]);
    } catch (error) {
      lastError = error;
      if (!retryableDatabaseError(error) || attempt === 2) break;
    } finally {
      await client.end().catch(() => undefined);
    }
  }
  throw lastError;
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  if (onCloudflareWorkers()) {
    return queryWithClient<Row>(await workerClientConfig(), text, values);
  }
  const connectionString = requireDatabaseUrl(process.env.DATABASE_URL);
  return getPool(connectionString).query<Row>(text, [...values]);
}
