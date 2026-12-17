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
  return <Image className="story-image" src={src} alt={alt} fill sizes={sizes} priority={priority} quality={70} />;
}
