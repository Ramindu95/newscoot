import type { Metadata } from "next";
import Link from "next/link";
import { unsubscribeSubscription } from "@/lib/newsletter";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ token?: string }> };

export default async function UnsubscribePage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const result = await unsubscribeSubscription(token);
  return (
    <main className="listing">
      <h1 className="page-title">{result.ok ? "You are unsubscribed" : "Unsubscribe failed"}</h1>
      <p className="muted">{result.message}</p>
      <p><Link href="/">Back to the latest stories</Link></p>
    </main>
  );
}
