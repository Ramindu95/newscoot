import { Client, Pool, type QueryResult, type QueryResultRow } from "pg";

type HyperdriveBinding = { connectionString?: string };
type WorkerEnv = { HYPERDRIVE?: HyperdriveBinding; DATABASE_URL?: string };

const globalForDatabase = globalThis as typeof globalThis & {
  newscootPool?: Pool;
  newscootPoolUrl?: string;
};

function supabaseConnection(connectionString: string) {
  return connectionString.includes("supabase.co") || connectionString.includes("supabase.com");
}

export function databaseConnectionString(connectionString: string): string {
  if (!supabaseConnection(connectionString)) return connectionString;
  if (/[?&]sslmode=/.test(connectionString)) {
    return connectionString.replace(/([?&])sslmode=[^&]*/g, "$1sslmode=no-verify");
  }
  const joiner = connectionString.includes("?") ? "&" : "?";
  return `${connectionString}${joiner}sslmode=no-verify`;
}

export function databaseSsl(connectionString: string): { rejectUnauthorized: false } | undefined {
  return supabaseConnection(connectionString) ? { rejectUnauthorized: false } : undefined;
}

function onCloudflareWorkers() {
  return globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

async function workerConnectionString(): Promise<string | undefined> {
  if (!onCloudflareWorkers()) return undefined;
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const bindings = env as WorkerEnv;
  return bindings.HYPERDRIVE?.connectionString || bindings.DATABASE_URL || process.env.DATABASE_URL;
}

function getPool(connectionString: string): Pool {
  if (!globalForDatabase.newscootPool || globalForDatabase.newscootPoolUrl !== connectionString) {
    void globalForDatabase.newscootPool?.end().catch(() => undefined);
    globalForDatabase.newscootPoolUrl = connectionString;
    globalForDatabase.newscootPool = new Pool({
      connectionString: databaseConnectionString(connectionString),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: databaseSsl(connectionString),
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
  const client = new Client({
    connectionString: databaseConnectionString(connectionString),
    ssl: databaseSsl(connectionString),
  });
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
  const workerConnection = await workerConnectionString();
  if (workerConnection) return queryWithClient<Row>(workerConnection, text, values);

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required. Copy .env.example to .env.local and set the Supabase session pooler URL.");
  }
  return getPool(connectionString).query<Row>(text, [...values]);
}
