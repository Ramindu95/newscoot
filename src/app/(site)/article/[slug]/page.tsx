import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AdSlot from "@/components/AdSlot";
import ArticleBody, { Toc } from "@/components/ArticleBody";
import CategoryLabel from "@/components/CategoryLabel";
import ReadingProgress from "@/components/ReadingProgress";
import ShareButtons from "@/components/ShareButtons";
import StoryCard from "@/components/StoryCard";
import AuthorBox from "@/components/AuthorBox";
import Comments from "@/components/Comments";
import ReportingNote from "@/components/ReportingNote";
import MostRead from "@/components/MostRead";
import Newsletter from "@/components/Newsletter";
import StoryImage from "@/components/StoryImage";
import {
  formatDate, formatTime, slugify,
} from "@/lib/data";
import { getAdjacent, getAuthor, getRelated, getStoriesByAuthor, getStory } from "@/lib/public-data";
import { authorProfile } from "@/lib/authors";
import { articleDiscoverability } from "@/lib/discoverability";
import { sectionAccent } from "@/lib/sections";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await getStory(slug);
  if (!story) return {};
  const found = await getAuthor(story.authorSlug);
  const author = found ? authorProfile(found) : undefined;
  const discovery = articleDiscoverability(story, author, SITE);
  const image = story.imageUrl ? [{ url: story.imageUrl, alt: story.imageAlt || story.title }] : undefined;
  return {
    title: discovery.title,
    description: discovery.description,
    keywords: story.tags,
    authors: author ? [{ name: author.name, url: `/author/${author.slug}` }] : undefined,
    alternates: { canonical: `/article/${story.slug}` },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    openGraph: {
      type: "article",
      url: `/article/${story.slug}`,
      title: discovery.title,
      description: discovery.description,
      publishedTime: story.publishedAt,
      modifiedTime: story.updatedAt,
      authors: author ? [author.name] : undefined,
      section: story.categoryName,
      tags: story.tags,
      images: image,
    },
    twitter: {
      card: story.imageUrl ? "summary_large_image" : "summary",
      title: discovery.title,
      description: discovery.description,
      images: image,
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const story = await getStory(slug);
  if (!story) notFound();
  const sectionLabel = story.categoryName || story.category;
  const [found, related, adjacent, byAuthor] = await Promise.all([
    getAuthor(story.authorSlug),
    getRelated(story, 3),
    getAdjacent(story),
    getStoriesByAuthor(story.authorSlug),
  ]);
  const author = found ? authorProfile(found) : undefined;
  const moreByAuthor = byAuthor.filter((s) => s.slug !== story.slug && !related.some((r) => r.slug === s.slug)).slice(0, 3);
  const discovery = articleDiscoverability(story, author, SITE);
  const url = discovery.url;

  return (
    <main className={`article c-${story.category}`} style={sectionAccent(story.category)}>
      <ReadingProgress storySlug={story.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(discovery.graph) }} />

      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${story.category}`}>{sectionLabel}</Link>
        <span aria-hidden="true">/</span>
        <span className="crumb-current" aria-current="page">{story.title}</span>
      </nav>

      <div className="article-layout">
        <div className="article-main">
          <CategoryLabel category={story.category} name={story.categoryName} developing={story.developing} />
          <h1>{story.title}</h1>
          <p className="dek">{story.dek}</p>

          <div className="byline">
            {author && (
              <>
                By <Link href={author.url}>{author.name}</Link>{author.role ? `, ${author.role}` : ""} –{" "}
              </>
            )}
            Published <time dateTime={story.publishedAt}>{formatDate(story.publishedAt)}, {formatTime(story.publishedAt)} UTC</time>
            {story.updatedAt && <> – Updated <time dateTime={story.updatedAt}>{formatDate(story.updatedAt)}, {formatTime(story.updatedAt)} UTC</time></>} – {story.readTime}
          </div>

          <ShareButtons url={url} title={story.title} storySlug={story.slug} />

          <figure className="hero-art">
            <div className={`art ${story.imageUrl ? "has-image" : ""}`}>
              <StoryImage src={story.imageUrl} alt={story.imageAlt || story.imageCaption || story.title} priority sizes="(max-width: 860px) 100vw, 720px" />
            </div>
            {(story.imageCaption || story.imageCredit) && <figcaption>{story.imageCaption}{story.imageCaption && story.imageCredit ? " · " : ""}{story.imageCredit && `Photo: ${story.imageCredit}`}</figcaption>}
          </figure>

          {story.developing && (story.liveUpdates?.length ?? 0) > 0 && (
            <section className="live-updates" aria-labelledby="live-updates-title">
              <div className="live-heading">
                <span className="live-dot" aria-hidden="true" />
                <h2 id="live-updates-title">Live updates</h2>
              </div>
              <ol>
                {[...(story.liveUpdates ?? [])].sort((a, b) => b.at.localeCompare(a.at)).map((update) => (
                  <li key={`${update.at}-${update.text}`}>
                    <time dateTime={update.at}>{formatTime(update.at)} UTC</time>
                    <p>{update.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <AdSlot size="leaderboard" />
          <Toc body={story.body} />
          <ArticleBody body={story.body} adAfter={Math.min(2, story.body.length - 1)} />

          {story.sources && story.sources.length > 0 && (
            <section className="sources" aria-labelledby="sources-title">
              <h2 id="sources-title">Sources</h2>
              <ol>
                {story.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> – {s.publisher}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <ReportingNote
            sourceCount={story.sources?.length ?? 0}
            aiAssisted={story.aiAssisted ?? false}
            publishedAt={story.publishedAt}
            updatedAt={story.updatedAt}
            authorName={author?.name ?? story.authorName ?? "the editorial desk"}
          />

          {author && <AuthorBox author={author} moreStories={moreByAuthor} totalStories={byAuthor.length} />}

          <div className="tags" aria-label="Tags">
            {story.tags.map((t) => (
              <Link key={t} href={`/tag/${slugify(t)}`}>{t}</Link>
            ))}
          </div>

          <Newsletter />

          <Comments storySlug={story.slug} />

          <AdSlot size="in-feed" />
        </div>
        <aside className="article-sidebar" aria-label="Recommended stories and offers">
          <AdSlot size="in-feed" />
          <MostRead />
        </aside>
      </div>

      {(adjacent.prev || adjacent.next) && (
        <nav className="prevnext" aria-label="More in this section">
          {adjacent.prev ? (
            <Link href={`/article/${adjacent.prev.slug}`}>
              <small>Previous in {sectionLabel}</small>
              {adjacent.prev.title}
            </Link>
          ) : <span />}
          {adjacent.next ? (
            <Link href={`/article/${adjacent.next.slug}`} className="right">
              <small>Next in {sectionLabel}</small>
              {adjacent.next.title}
            </Link>
          ) : <span />}
        </nav>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="related">
          <h2 className="sec" id="related-title">Related stories</h2>
          <div className="grid">
            {related.map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
