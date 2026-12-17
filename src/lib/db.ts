import { Client, Pool, type ClientConfig, type QueryResult, type QueryResultRow } from "pg";
import "pg-cloudflare";

type HyperdriveBinding = { connectionString?: string };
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

function pgClientConfig(connectionString: string): ClientConfig {
  const normalized = databaseConnectionString(connectionString);
  const connection = normalized
    .replace(/([?&])sslmode=[^&]*/g, "$1")
    .replace(/([?&])uselibpqcompat=[^&]*/g, "$1")
    .replace(/\?&/g, "?")
    .replace(/[?&]$/g, "");
  return {
    connectionString: connection,
    ssl: databaseSsl(normalized),
  };
}

function onCloudflareWorkers() {
  return globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

async function workerDatabaseUrl(): Promise<string | undefined> {
  if (!onCloudflareWorkers()) return undefined;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const bindings = env as WorkerEnv;
    return bindings.DATABASE_URL || bindings.HYPERDRIVE?.connectionString || process.env.DATABASE_URL;
  } catch (error) {
    console.error("Cloudflare database binding was not available", error instanceof Error ? error.message : "unknown error");
    return process.env.DATABASE_URL;
  }
}

function requireDatabaseUrl(connectionString: string | undefined): string {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required. Copy .env.example to .env.local and set the Supabase session pooler URL.");
  }
  return connectionString;
}

function getPool(connectionString: string): Pool {
  if (!globalForDatabase.newscootPool || globalForDatabase.newscootPoolUrl !== connectionString) {
    void globalForDatabase.newscootPool?.end().catch(() => undefined);
    globalForDatabase.newscootPoolUrl = connectionString;
    globalForDatabase.newscootPool = new Pool({
      ...pgClientConfig(connectionString),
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

async function queryWithClient<Row extends QueryResultRow>(
  connectionString: string,
  text: string,
  values: readonly unknown[],
): Promise<QueryResult<Row>> {
  const client = new Client(pgClientConfig(connectionString));
  await client.connect();
  try {
    return await client.query<Row>(text, [...values]);
  } finally {
    await client.end();
  }
}

export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  const connectionString = requireDatabaseUrl((await workerDatabaseUrl()) || process.env.DATABASE_URL);
  if (onCloudflareWorkers()) return queryWithClient<Row>(connectionString, text, values);
  return getPool(connectionString).query<Row>(text, [...values]);
}
