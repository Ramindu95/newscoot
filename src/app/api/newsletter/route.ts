import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { newSubscriberToken, sendSubscriptionEmail } from "@/lib/newsletter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signupSchema = z.object({ email: z.string().trim().email().max(254) }).strict();

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const { token, hash } = newSubscriberToken();
  try {
    const saved = await query<{ status: string }>(
      `INSERT INTO newsletter_subscribers (email, status, confirmation_token_hash, unsubscribed_at)
       VALUES ($1, 'pending', $2, NULL)
       ON CONFLICT (email) DO UPDATE SET
         status = CASE WHEN newsletter_subscribers.status = 'subscribed' THEN 'subscribed' ELSE 'pending' END,
         confirmation_token_hash = CASE
           WHEN newsletter_subscribers.status = 'subscribed' THEN newsletter_subscribers.confirmation_token_hash
           ELSE EXCLUDED.confirmation_token_hash
         END,
         unsubscribed_at = NULL
       RETURNING status`,
      [email, hash],
    );
    if (saved.rows[0]?.status === "subscribed") {
      return NextResponse.json({ message: "This address is already confirmed." }, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    let delivery: "sent" | "unconfigured";
    try {
      delivery = (await sendSubscriptionEmail(email, token)).delivery;
    } catch (error) {
      console.error("Newsletter confirmation email failed", error);
      return NextResponse.json({ error: "We could not send the confirmation email. Try again in a few minutes." }, { status: 503 });
    }

    if (delivery === "sent") {
      return NextResponse.json({ message: "Check your email to confirm the subscription. The message includes an unsubscribe link." }, {
        status: 202,
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (process.env.NODE_ENV === "production") {
      console.error("Newsletter confirmation email is not configured.");
      return NextResponse.json({ error: "We could not send the confirmation email. Try again later." }, { status: 503 });
    }
    const confirmUrl = `${new URL(request.url).origin}/newsletter/confirm?token=${encodeURIComponent(token)}`;
    return NextResponse.json({
      message: "Email delivery is not configured on this machine. Use the confirmation link to finish signup.",
      confirmUrl,
    }, {
      status: 202,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Newsletter signup failed", error);
    return NextResponse.json({ error: "Unable to save signup right now." }, { status: 500 });
  }
}
