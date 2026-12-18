import { writeAdminAudit } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { matchesImageSignature } from "@/lib/images";
import { deleteMediaObject, mediaObjectKey, mediaStorageConfigured, uploadMediaObject } from "@/lib/media-store";

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
export const ALLOWED_MEDIA_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export type StoredMedia = {
  id: number | string;
  filename: string;
  mime_type: string;
  alt_text: string;
  credit: string;
  caption: string;
  created_at: string;
};

export class MediaInputError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function storeMediaAsset(input: {
  userId: string;
  filename: string;
  mime: string;
  content: Buffer;
  altText?: string;
  credit?: string;
  caption?: string;
  source?: string;
}): Promise<StoredMedia> {
  if (!ALLOWED_MEDIA_MIME.has(input.mime)) throw new MediaInputError("Use a JPEG, PNG, WebP, GIF, or AVIF image.", 415);
  if (input.content.byteLength < 1 || input.content.byteLength > MAX_MEDIA_BYTES) {
    throw new MediaInputError("Image must be smaller than 10 MB.", 413);
  }
  if (!matchesImageSignature(input.content, input.mime)) {
    throw new MediaInputError("The file contents do not match the image type.", 415);
  }

  const altText = (input.altText ?? "").trim().slice(0, 500);
  const credit = (input.credit ?? "").trim().slice(0, 250);
  const caption = (input.caption ?? "").trim().slice(0, 500);
  const objectKey = (await mediaStorageConfigured()) ? mediaObjectKey(input.mime) : null;
  try {
    if (objectKey) await uploadMediaObject(objectKey, input.content, input.mime);
    const result = await query<StoredMedia>(
      `INSERT INTO media_assets (filename, mime_type, content, object_key, alt_text, credit, caption)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, filename, mime_type, alt_text, credit, caption, created_at`,
      [input.filename.slice(0, 255), input.mime, objectKey ? null : input.content, objectKey, altText, credit, caption],
    );
    const asset = result.rows[0];
    await writeAdminAudit(input.userId, "upload", "media", String(asset.id), {
      filename: asset.filename,
      mimeType: asset.mime_type,
      bytes: input.content.byteLength,
      ...(input.source ? { source: input.source } : {}),
    });
    return asset;
  } catch (error) {
    if (objectKey) await deleteMediaObject(objectKey).catch(() => undefined);
    throw error;
  }
}
