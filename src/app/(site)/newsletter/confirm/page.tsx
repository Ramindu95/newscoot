import type { Metadata } from "next";
import Link from "next/link";
import { confirmSubscription } from "@/lib/newsletter";

export const metadata: Metadata = { title: "Confirm subscription", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ConfirmSubscriptionPage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const result = await confirmSubscription(token);
  return (
    <main className="listing">
      <h1 className="page-title">{result.ok ? "Subscription confirmed" : "Confirmation failed"}</h1>
      <p className="muted">{result.message}</p>
      <p><Link href="/">Back to the latest stories</Link></p>
    </main>
  );
}
