import Link from "next/link";
import MostRead from "@/components/MostRead";

export default function NotFoundView() {
  return (
    <main className="listing">
      <h1 className="page-title">Page not found</h1>
      <p className="muted">The page you were looking for doesn’t exist or has moved.</p>
      <p><Link href="/">Go to the home page</Link> or <Link href="/search">search the site</Link>.</p>
      <MostRead />
    </main>
  );
}
