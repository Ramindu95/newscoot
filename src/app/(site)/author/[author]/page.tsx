import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StoryCard from "@/components/StoryCard";
import { getAuthor, getStoriesByAuthor } from "@/lib/public-data";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ author: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { author } = await params;
  const a = await getAuthor(author);
  if (!a) return {};
  return { title: a.name, description: a.bio, alternates: { canonical: `/author/${author}` } };
}

export default async function AuthorPage({ params }: Props) {
  const { author } = await params;
  const a = await getAuthor(author);
  if (!a) notFound();
  const stories = await getStoriesByAuthor(a.slug);
  return (
    <main className="listing">
      <h1 className="page-title">{a.name}</h1>
      <p className="muted bio">{a.bio}</p>
      <div className="grid">
        {stories.map((s) => (
          <StoryCard key={s.slug} story={s} />
        ))}
      </div>
    </main>
  );
}
