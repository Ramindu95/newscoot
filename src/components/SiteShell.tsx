import Link from "next/link";
import AccountMenu from "@/components/AccountMenu";
import BackToTop from "@/components/BackToTop";
import CookieBanner from "@/components/CookieBanner";
import DevelopingStrip from "@/components/DevelopingStrip";
import InlineSearch from "@/components/InlineSearch";
import ScrollMasthead from "@/components/ScrollMasthead";
import SectionTabs from "@/components/SectionTabs";
import ThemeToggle from "@/components/ThemeToggle";
import { siteDiscoverability } from "@/lib/discoverability";
import { getPublicSections } from "@/lib/public-data";
import { SITE } from "@/lib/site";

function databaseFailure(error: unknown) {
  const message = error instanceof Error ? error.message : "The database query failed.";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgresql://***").slice(0, 300);
}

export default async function SiteShell({ children }: { children: React.ReactNode }) {
  let sections;
  try {
    sections = await getPublicSections();
  } catch (error) {
    const message = databaseFailure(error);
    console.error("Database query failed", message);
    return (
      <main className="listing">
        <p className="error-kicker">Something went wrong</p>
        <h1 className="page-title">We couldn’t load this page.</h1>
        <p className="muted">{message}</p>
      </main>
    );
  }
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteDiscoverability(SITE)) }} />
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="wrap">
        <ScrollMasthead>
          <DevelopingStrip />
          <header className="top">
            <Link className="logo" href="/" aria-label={`${SITE.name} home`}>
              <span className="logo-mark" aria-hidden="true">N</span>
              news<span>coot</span>
            </Link>
            <div className="top-right">
              <span className="date">{today}</span>
              <InlineSearch />
              <div className="desktop-tools">
                <AccountMenu />
                <ThemeToggle />
              </div>
            </div>
          </header>
          <SectionTabs
            sections={sections}
            menuTools={(
              <>
                <ThemeToggle />
                <AccountMenu />
              </>
            )}
          />
        </ScrollMasthead>
        <div id="main-content" tabIndex={-1}>{children}</div>
        <footer>
          <div className="row">
            <div>© 2026 {SITE.name}</div>
            <nav aria-label="Footer">
              <Link href="/about">About</Link>
              <Link href="/editorial-policy">Editorial policy</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/privacy">Privacy policy</Link>
              <Link href="/terms">Terms</Link>
              <a href="/feed.xml">RSS</a>
            </nav>
          </div>
        </footer>
      </div>
      <CookieBanner />
      <BackToTop />
    </>
  );
}
