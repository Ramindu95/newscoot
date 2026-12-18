import Image from "next/image";

export default function StoryImage({
  src,
  alt,
  priority = false,
  sizes,
}: {
  src?: string;
  alt: string;
  priority?: boolean;
  sizes: string;
}) {
  if (!src) return null;
  // Cloudflare's /_next/image handler fetches local /api/media URLs from ASSETS, which 404s.
  // Serve the Worker media route directly so published story photos show up.
  return (
    <Image
      className="story-image"
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      quality={70}
      unoptimized
    />
  );
}
