"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CategoryLabel from "@/components/CategoryLabel";
import { authorInitials, formatDate, type CategorySlug } from "@/lib/data";
import { sectionAccent } from "@/lib/sections";

type FavoriteStory = {
  slug: string;
  title: string;
  category: string | null;
  categoryName: string | null;
  publishedAt: string;
  authorName: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
};

export default function FavoritesList() {
  const [stories, setStories] = useState<FavoriteStory[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/favorites", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (!response.ok) throw new Error("Unable to load favorites.");
        const payload = await response.json() as { stories: FavoriteStory[] };
        setStories(payload.stories);
      })
      .catch(() => {
        if (active) setError("Favorites could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  async function remove(slug: string) {
    const response = await fetch(`/api/favorites?story=${encodeURIComponent(slug)}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    if (!response.ok) {
      setError("Unable to remove that story.");
      return;
    }
    setStories((current) => current?.filter((story) => story.slug !== slug) ?? current);
  }

  return (
    <section className="favorites" aria-labelledby="favorites-title">
      <h2 className="sec" id="favorites-title">Favorites {stories ? <span>{stories.length}</span> : null}</h2>
      <div className="favorite-panel">
        <div className="favorite-scroll">
          {error && <p className="auth-error" role="alert">{error}</p>}
          {stories === null && !error ? <p>Loading saved stories…</p> : null}
          {stories?.length === 0 ? <p className="favorite-empty">No saved stories yet. Use Save on a story to keep it here.</p> : null}
          {stories && stories.length > 0 && (
            <ul className="favorite-list">
              {stories.map((story) => {
                const category = (story.category ?? "news") as CategorySlug;
                const author = story.authorName || "Editorial Desk";
                return (
                  <li key={story.slug}>
                    <Link className={`favorite-story secondary-story c-${category}`} href={`/article/${story.slug}`} style={sectionAccent(category)}>
                      <span className={`secondary-art art ${story.imageUrl ? "has-image" : ""}`}>
                        {story.imageUrl ? <img className="story-image" src={story.imageUrl} alt={story.imageAlt || ""} /> : null}
                      </span>
                      <span>
                        <CategoryLabel category={category} name={story.categoryName ?? undefined} />
                        <span className="favorite-title">{story.title}</span>
                        <span className="card-meta">
                          <span className="author-avatar" aria-hidden="true">{authorInitials(author)}</span>
                          <span>{author}</span>
                          <time dateTime={story.publishedAt}>{formatDate(story.publishedAt)}</time>
                        </span>
                      </span>
                    </Link>
                    <button type="button" className="favorite-remove" onClick={() => remove(story.slug)}>Remove</button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
