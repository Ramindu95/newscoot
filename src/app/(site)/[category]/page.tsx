import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomeView from "@/components/HomeView";
import { getSection } from "@/lib/public-data";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const section = await getSection(category);
  if (!section) return {};
  return {
    title: section.name,
    description: `Latest ${section.name.toLowerCase()} stories from ${SITE.name}.`,
    alternates: { canonical: `/${category}` },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { category } = await params;
  const section = await getSection(category);
  if (!section) notFound();
  return <HomeView category={section.slug} sectionName={section.name} />;
}
