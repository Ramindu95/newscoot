import type { Metadata } from "next";
import StaticPage from "@/components/StaticPage";
import { STATIC_PAGES } from "@/lib/pages";

export const metadata: Metadata = {
  title: STATIC_PAGES["editorial-policy"].title,
  description: STATIC_PAGES["editorial-policy"].description,
  alternates: { canonical: "/editorial-policy" },
};

export default function Page() {
  return <StaticPage slug="editorial-policy" />;
}
