import type { Metadata } from "next";
import StaticPage from "@/components/StaticPage";
import { STATIC_PAGES } from "@/lib/pages";

export const metadata: Metadata = {
  title: STATIC_PAGES["about"].title,
  description: STATIC_PAGES["about"].description,
  alternates: { canonical: "/about" },
};

export default function Page() {
  return <StaticPage slug="about" />;
}
