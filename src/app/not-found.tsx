import type { Metadata } from "next";
import NotFoundView from "@/components/NotFoundView";
import SiteShell from "@/components/SiteShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundView />
    </SiteShell>
  );
}
