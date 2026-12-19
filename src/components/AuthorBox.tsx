import Link from "next/link";
import { authorInitials, formatRelativeTime, type Story } from "@/lib/data";
import type { AuthorProfile } from "@/lib/authors";

export default function AuthorBox({ author, moreStories, totalStories }: { author: AuthorProfile; moreStories: Story[]; totalStories: number }) {
  return (
    <section className="author-box" aria-labelledby="author-box-title">
      <div className="author-box-head">
        <span className="author-box-avatar" aria-hidden="true">{authorInitials(author.name)}</span>
        <div>
          <span className="author-box-kicker">About the author</span>
          <h2 id="author-box-title"><Link href={author.url}>{author.name}</Link></h2>
          <p className="author-box-role">{author.role}</p>
        </div>
      </div>
      <p className="author-box-bio">{author.bio}</p>
      {author.expertise.length > 0 && (
        <div className="author-box-expertise">
          <span>Covers:</span>
          <ul>{author.expertise.map((topic) => <li key={topic}>{topic}</li>)}</ul>
        </div>
      )}
      {moreStories.length > 0 && (
        <div className="author-box-more">
          <h3>More from {author.name}</h3>
          <ul>
            {moreStories.map((story) => (
              <li key={story.slug}>
                <Link href={`/article/${story.slug}`}>{story.title}</Link>
                <time dateTime={story.publishedAt}>{formatRelativeTime(story.publishedAt)}</time>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link className="author-box-link" href={author.url}>
        View profile{totalStories > 1 ? ` and all ${totalStories} articles` : ""} →
      </Link>
    </section>
  );
}
