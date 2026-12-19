import Link from "next/link";
import AdSlot from "./AdSlot";
import CategoryLabel from "./CategoryLabel";
import MostRead from "./MostRead";
import Newsletter from "./Newsletter";
import StoryCard from "./StoryCard";
import StoryImage from "./StoryImage";
import { authorInitials, formatDate, formatRelativeTime, formatTime } from "@/lib/data";
import { arrangeHome } from "@/lib/home";
import { getStories } from "@/lib/public-data";
import { sectionAccent } from "@/lib/sections";

export default async function HomeView({ category, sectionName, sectionIntro }: { category?: string; sectionName?: string; sectionIntro?: string }) {
  const stories = await getStories(category);
  const todaySource = category ? await getStories() : stories;
  const { lead, secondary, latest, today } = arrangeHome(stories, todaySource, { respectSlots: !category });
  const LeadHeading = category ? "h2" : "h1";

  return (
    <main>
      {category && sectionName && (
        <header className="section-header">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{sectionName}</span>
          </nav>
          <h1 className="page-title">{sectionName}</h1>
          {sectionIntro && <p className="muted section-intro">{sectionIntro}</p>}
        </header>
      )}
      <section className="hero" aria-label={category ? `Featured ${sectionName ?? ""} stories` : "Featured stories"}>
        {lead ? (
          <Link className={`lead c-${lead.category}`} href={`/article/${lead.slug}`} style={sectionAccent(lead.category)}>
            <div className={`art ${lead.imageUrl ? "has-image" : ""}`}>
              <StoryImage src={lead.imageUrl} alt={lead.imageAlt || lead.title} priority sizes="(max-width: 860px) 100vw, 66vw" />
            </div>
            <div className="body">
              <CategoryLabel category={lead.category} name={lead.categoryName} developing={lead.developing} />
              <LeadHeading className="lead-title">{lead.title}</LeadHeading>
              <p>{lead.dek}</p>
              <div className="meta">
                {(lead.authorName || lead.authorSlug) && <span>By {lead.authorName || lead.authorSlug}</span>}
                <time dateTime={lead.publishedAt}>{formatDate(lead.publishedAt)}, {formatTime(lead.publishedAt)} UTC</time>
                <span>{lead.readTime}</span>
              </div>
            </div>
          </Link>
        ) : (
          <div className="empty">Stories for this section are on the way. Check back soon.</div>
        )}

        <aside className="hero-side" aria-label="Today’s stories">
          {secondary.map((story) => {
            const byline = story.authorName || story.authorSlug;
            return (
            <Link className={`secondary-story c-${story.category}`} href={`/article/${story.slug}`} key={story.slug} style={sectionAccent(story.category)}>
              <div className={`secondary-art art ${story.imageUrl ? "has-image" : ""}`}>
                <StoryImage src={story.imageUrl} alt={story.imageAlt || story.title} sizes="(max-width: 860px) 112px, 140px" />
              </div>
              <div>
                <CategoryLabel category={story.category} name={story.categoryName} />
                <h2>{story.title}</h2>
                <div className="card-meta">
                  <span className="author-avatar" aria-label={`By ${byline}`}>{authorInitials(byline)}</span>
                  <time dateTime={story.publishedAt}>{formatRelativeTime(story.publishedAt)}</time>
                  <span>{story.readTime}</span>
                </div>
              </div>
            </Link>
            );
          })}
          <div className="today">
          <h2>Today</h2>
          <ol>
            {today.map((story) => (
              <li key={story.slug}>
                <time dateTime={story.publishedAt}>{formatTime(story.publishedAt)}</time>
                <div>
                  <CategoryLabel category={story.category} name={story.categoryName} />
                  <Link href={`/article/${story.slug}`}>{story.title}</Link>
                </div>
              </li>
            ))}
          </ol>
            <p className="tz">Times in UTC</p>
          </div>
        </aside>
      </section>

      <AdSlot size="leaderboard" />

      <h2 className="sec" id="latest-title">
        {sectionName ? `Latest in ${sectionName}` : "Latest"}
      </h2>
      <section className="grid" aria-labelledby="latest-title">
        {lead && latest.length === 0 && <div className="empty">That is everything in this section for now.</div>}
        {latest.map((story) => (
          <StoryCard key={story.slug} story={story} />
        ))}
      </section>

      <MostRead />
      <AdSlot size="in-feed" />
      <Newsletter />
    </main>
  );
}
