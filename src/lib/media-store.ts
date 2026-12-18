const bucket = "newscoot-images";
const defaultProjectUrl = "https://rjibxebqmeglxwktgtka.supabase.co";

type WorkerEnv = { SUPABASE_SECRET_KEY?: string; SUPABASE_URL?: string };

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

function onCloudflareWorkers() {
  return globalThis.navigator?.userAgent === "Cloudflare-Workers";
}

async function storageConfig() {
  let projectUrl = process.env.SUPABASE_URL?.trim();
  let secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (onCloudflareWorkers()) {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const { env } = await getCloudflareContext({ async: true });
      const bindings = env as WorkerEnv;
      projectUrl = bindings.SUPABASE_URL?.trim() || projectUrl;
      secret = bindings.SUPABASE_SECRET_KEY?.trim() || secret;
    } catch (error) {
      console.error("Cloudflare storage binding was not available", error instanceof Error ? error.message : "unknown error");
    }
  }
  return {
    projectUrl: (projectUrl || defaultProjectUrl).replace(/\/$/, ""),
    secret: secret || undefined,
  };
}

export function supabaseProjectUrl() {
  return (process.env.SUPABASE_URL || defaultProjectUrl).replace(/\/$/, "");
}

export async function mediaStorageConfigured() {
  const { secret } = await storageConfig();
  return Boolean(secret);
}

export function mediaObjectKey(mime: string, id = crypto.randomUUID()) {
  return `media/${id}.${extensions[mime] ?? "img"}`;
}

function objectUrl(projectUrl: string, key: string) {
  const path = key.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${projectUrl}/storage/v1/object/${bucket}/${path}`;
}

function storageHeaders(secret: string, mime?: string) {
  return {
    Authorization: `Bearer ${secret}`,
    apikey: secret,
    ...(mime ? { "Content-Type": mime } : {}),
  };
}

export async function uploadMediaObject(key: string, bytes: Uint8Array, mime: string) {
  const { projectUrl, secret } = await storageConfig();
  if (!secret) return false;
  const response = await fetch(objectUrl(projectUrl, key), {
    method: "POST",
    headers: { ...storageHeaders(secret, mime), "x-upsert": "true", "cache-control": "public, max-age=86400" },
    body: Buffer.from(bytes),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Supabase image upload failed", response.status, detail.slice(0, 300));
    throw new Error("Image storage rejected the upload.");
  }
  return true;
}

export async function readMediaObject(key: string) {
  const { projectUrl, secret } = await storageConfig();
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is required to read an image from storage.");
  const response = await fetch(objectUrl(projectUrl, key), { headers: storageHeaders(secret) });
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) {
    console.error("Supabase image read failed", response.status);
    throw new Error("Image storage did not return the file.");
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function deleteMediaObject(key: string) {
  const { projectUrl, secret } = await storageConfig();
  if (!secret) return;
  const response = await fetch(objectUrl(projectUrl, key), { method: "DELETE", headers: storageHeaders(secret) });
  if (!response.ok && response.status !== 404) console.error("Supabase image delete failed", response.status);
}

export async function mediaBytes(asset: { object_key: string | null; content: Buffer | null }) {
  if (asset.object_key) return readMediaObject(asset.object_key);
  if (!asset.content) return null;
  return new Uint8Array(asset.content);
}
