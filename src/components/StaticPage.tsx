import ArticleBody from "./ArticleBody";
import { STATIC_PAGES } from "@/lib/pages";

export default function StaticPage({ slug }: { slug: keyof typeof STATIC_PAGES }) {
  const page = STATIC_PAGES[slug];
  return (
    <main className="article">
      <h1>{page.title}</h1>
      <ArticleBody body={page.body} />
    </main>
  );
}
