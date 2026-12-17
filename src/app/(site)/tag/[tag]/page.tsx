import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StoryCard from "@/components/StoryCard";
import { getStoriesByTag } from "@/lib/public-data";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ tag: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params;
  const result = await getStoriesByTag(tag);
  if (!result) return {};
  return { title: result.name, description: `Stories about ${result.name} on ${SITE.name}.`, alternates: { canonical: `/tag/${tag}` } };
}

export default async function TagPage({ params }: Props) {
  const { tag } = await params;
  const result = await getStoriesByTag(tag);
  if (!result) notFound();
  return (
    <main className="listing">
      <h1 className="page-title">{result.name}</h1>
      <p className="muted">{result.stories.length} {result.stories.length === 1 ? "story" : "stories"}</p>
      <div className="grid">
        {result.stories.map((s) => (
          <StoryCard key={s.slug} story={s} />
        ))}
      </div>
    </main>
  );
}
