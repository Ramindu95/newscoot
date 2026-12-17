import Link from "next/link";
import { getDevelopingStory } from "@/lib/public-data";

export default async function DevelopingStrip() {
  const story = await getDevelopingStory();
  if (!story) return null;
  return (
    <div className="strip">
      <span className="flag">Developing</span>
      <Link href={`/article/${story.slug}`}>{story.title}</Link>
    </div>
  );
}
