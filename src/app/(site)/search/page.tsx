import type { Metadata } from "next";
import StoryCard from "@/components/StoryCard";
import { searchStories } from "@/lib/public-data";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q = "" } = await searchParams;
  const results = await searchStories(q);
  return (
    <main className="listing">
      <h1 className="page-title">Search</h1>
      <form action="/search" method="get" className="search-form" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Search stories" aria-label="Search stories" />
        <button type="submit">Search</button>
      </form>
      {q && (
        <p className="muted">
          {results.length} {results.length === 1 ? "result" : "results"} for “{q}”
        </p>
      )}
      <div className="grid">
        {results.map((s) => (
          <StoryCard key={s.slug} story={s} />
        ))}
      </div>
      {q && results.length === 0 && <div className="empty">Nothing found. Try a different word.</div>}
    </main>
  );
}
