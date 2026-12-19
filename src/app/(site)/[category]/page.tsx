import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomeView from "@/components/HomeView";
import { getSection } from "@/lib/public-data";
import { sectionDescription } from "@/lib/sections";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const section = await getSection(category);
  if (!section) return {};
  const description = sectionDescription(section.slug, section.name);
  return {
    title: `${section.name} News`,
    description,
    alternates: { canonical: `/${category}` },
    // An empty section is thin content: keep it out of search until it has stories.
    robots: section.storyCount > 0 ? undefined : { index: false, follow: true },
    openGraph: { type: "website", url: `/${category}`, title: `${section.name} News | ${SITE.name}`, description },
    twitter: { card: "summary", title: `${section.name} News | ${SITE.name}`, description },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const section = await getSection(category);
  if (!section) notFound();
  const description = sectionDescription(section.slug, section.name);
  const url = `${SITE.url}/${section.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        url,
        name: `${section.name} News`,
        description,
        isPartOf: { "@id": `${SITE.url}/#website` },
        publisher: { "@id": `${SITE.url}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
          { "@type": "ListItem", position: 2, name: section.name, item: url },
        ],
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <HomeView category={section.slug} sectionName={section.name} sectionIntro={description} />
    </>
  );
}
