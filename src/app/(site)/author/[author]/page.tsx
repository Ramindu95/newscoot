import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StoryCard from "@/components/StoryCard";
import { authorInitials } from "@/lib/data";
import { authorPersonSchema, authorProfile } from "@/lib/authors";
import { getAuthor, getStoriesByAuthor } from "@/lib/public-data";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ author: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { author } = await params;
  const found = await getAuthor(author);
  if (!found) return {};
  const profile = authorProfile(found);
  const title = `${profile.name}, ${profile.role}`;
  const description = profile.bio.length > 160 ? `${profile.bio.slice(0, 157).trimEnd()}…` : profile.bio;
  return {
    title,
    description,
    alternates: { canonical: `/author/${profile.slug}` },
    openGraph: { type: "profile", url: `/author/${profile.slug}`, title: `${title} | ${SITE.name}`, description },
    twitter: { card: "summary", title: `${title} | ${SITE.name}`, description },
  };
}

export default async function AuthorPage({ params }: Props) {
  const { author } = await params;
  const found = await getAuthor(author);
  if (!found) notFound();
  const profile = authorProfile(found);
  const stories = await getStoriesByAuthor(profile.slug);
  const url = `${SITE.url}${profile.url}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${url}#page`,
        url,
        name: profile.name,
        isPartOf: { "@id": `${SITE.url}/#website` },
        mainEntity: authorPersonSchema(profile, SITE.url),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
          { "@type": "ListItem", position: 2, name: profile.name, item: url },
        ],
      },
    ],
  };
  return (
    <main className="listing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{profile.name}</span>
      </nav>
      <header className="author-profile">
        <span className="author-box-avatar" aria-hidden="true">{authorInitials(profile.name)}</span>
        <div>
          <h1 className="page-title">{profile.name}</h1>
          <p className="author-profile-role">{profile.role}</p>
          <p className="bio">{profile.bio}</p>
          {profile.expertise.length > 0 && (
            <ul className="author-profile-expertise" aria-label="Areas of coverage">
              {profile.expertise.map((topic) => <li key={topic}>{topic}</li>)}
            </ul>
          )}
        </div>
      </header>
      <h2 className="sec">{stories.length ? `${stories.length} ${stories.length === 1 ? "article" : "articles"} by ${profile.name}` : `No articles by ${profile.name} yet`}</h2>
      <div className="grid">
        {stories.map((s) => (
          <StoryCard key={s.slug} story={s} />
        ))}
      </div>
    </main>
  );
}
