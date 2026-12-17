import type { Metadata } from "next";
import StaticPage from "@/components/StaticPage";
import { STATIC_PAGES } from "@/lib/pages";

export const metadata: Metadata = {
  title: STATIC_PAGES["terms"].title,
  description: STATIC_PAGES["terms"].description,
  alternates: { canonical: "/terms" },
};

export default function Page() {
  return <StaticPage slug="terms" />;
}
