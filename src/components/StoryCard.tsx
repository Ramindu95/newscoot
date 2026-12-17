import Link from "next/link";
import CategoryLabel from "./CategoryLabel";
import StoryImage from "./StoryImage";
import { authorInitials, formatRelativeTime, type Story } from "@/lib/data";
import { sectionAccent } from "@/lib/sections";

export default function StoryCard({ story }: { story: Story }) {
  const byline = story.authorName || story.authorSlug;
  return (
    <Link className={`card c-${story.category}`} href={`/article/${story.slug}`} style={sectionAccent(story.category)}>
      <div className={`art ${story.imageUrl ? "has-image" : ""}`}>
        <StoryImage src={story.imageUrl} alt={story.imageAlt || story.title} sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 33vw" />
      </div>
      <div className="body">
        <CategoryLabel category={story.category} name={story.categoryName} />
        <h3>{story.title}</h3>
        <p>{story.dek}</p>
        <div className="card-meta">
          <span className="author-avatar" aria-label={`By ${byline}`}>{authorInitials(byline)}</span>
          <time dateTime={story.publishedAt}>{formatRelativeTime(story.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          <span>{story.readTime}</span>
        </div>
      </div>
    </Link>
  );
}
