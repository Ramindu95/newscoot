const bucket = "newscoot-images";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
};

export function supabaseProjectUrl() {
  return (process.env.SUPABASE_URL || "https://rjibxebqmeglxwktgtka.supabase.co").replace(/\/$/, "");
}

export function mediaStorageConfigured() {
  return Boolean(process.env.SUPABASE_SECRET_KEY?.trim());
}

export function mediaObjectKey(mime: string, id = crypto.randomUUID()) {
  return `media/${id}.${extensions[mime] ?? "img"}`;
}

function storageSecret() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  return secret || undefined;
}

function objectUrl(key: string) {
  const path = key.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${supabaseProjectUrl()}/storage/v1/object/${bucket}/${path}`;
}

function storageHeaders(secret: string, mime?: string) {
  return {
    Authorization: `Bearer ${secret}`,
    apikey: secret,
    ...(mime ? { "Content-Type": mime } : {}),
  };
}

export async function uploadMediaObject(key: string, bytes: Uint8Array, mime: string) {
  const secret = storageSecret();
  if (!secret) return false;
  const response = await fetch(objectUrl(key), {
    method: "POST",
    headers: { ...storageHeaders(secret, mime), "x-upsert": "true", "cache-control": "public, max-age=86400" },
    body: Buffer.from(bytes),
  });
  if (!response.ok) {
    console.error("Supabase image upload failed", response.status);
    throw new Error("Image storage rejected the upload.");
  }
  return true;
}

export async function readMediaObject(key: string) {
  const secret = storageSecret();
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is required to read an image from storage.");
  const response = await fetch(objectUrl(key), { headers: storageHeaders(secret) });
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) {
    console.error("Supabase image read failed", response.status);
    throw new Error("Image storage did not return the file.");
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function deleteMediaObject(key: string) {
  const secret = storageSecret();
  if (!secret) return;
  const response = await fetch(objectUrl(key), { method: "DELETE", headers: storageHeaders(secret) });
  if (!response.ok && response.status !== 404) console.error("Supabase image delete failed", response.status);
}

export async function mediaBytes(asset: { object_key: string | null; content: Buffer | null }) {
  if (asset.object_key) return readMediaObject(asset.object_key);
  if (!asset.content) return null;
  return new Uint8Array(asset.content);
}
