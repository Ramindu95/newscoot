import type { Metadata } from "next";
import StaticPage from "@/components/StaticPage";
import { STATIC_PAGES } from "@/lib/pages";

export const metadata: Metadata = {
  title: STATIC_PAGES["contact"].title,
  description: STATIC_PAGES["contact"].description,
  alternates: { canonical: "/contact" },
};

export default function Page() {
  return <StaticPage slug="contact" />;
}
