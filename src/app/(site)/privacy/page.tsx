import type { Metadata } from "next";
import StaticPage from "@/components/StaticPage";
import { STATIC_PAGES } from "@/lib/pages";

export const metadata: Metadata = {
  title: STATIC_PAGES["privacy"].title,
  description: STATIC_PAGES["privacy"].description,
  alternates: { canonical: "/privacy" },
};

export default function Page() {
  return <StaticPage slug="privacy" />;
}
