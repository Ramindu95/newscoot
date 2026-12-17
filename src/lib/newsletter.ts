import { createHash, randomBytes } from "node:crypto";
import { query } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/mail";
import { SITE } from "@/lib/site";

export function newSubscriberToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function sendSubscriptionEmail(email: string, token: string) {
  const confirmUrl = `${SITE.url}/newsletter/confirm?token=${encodeURIComponent(token)}`;
  const unsubscribeUrl = `${SITE.url}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
  const delivery = await sendTransactionalEmail({
    to: email,
    subject: "Confirm your newscoot newsletter",
    text: [
      "Confirm your subscription to the newscoot morning briefing:",
      confirmUrl,
      "",
      "You can unsubscribe at any time:",
      unsubscribeUrl,
    ].join("\n"),
  });
  return { delivery, confirmUrl, unsubscribeUrl };
}

export async function confirmSubscription(token: string) {
  if (!token) return { ok: false as const, message: "This confirmation link is missing or no longer works." };
  const result = await query<{ status: string }>(
    "SELECT status FROM newsletter_subscribers WHERE confirmation_token_hash = $1",
    [hashToken(token)],
  );
  const subscriber = result.rows[0];
  if (!subscriber) return { ok: false as const, message: "This confirmation link is missing or no longer works." };
  if (subscriber.status === "subscribed") return { ok: true as const, message: "This address is already confirmed." };
  if (subscriber.status === "unsubscribed") {
    return { ok: false as const, message: "This address is unsubscribed. Sign up again from the site to rejoin." };
  }
  await query(
    `UPDATE newsletter_subscribers
     SET status = 'subscribed', confirmed_at = now()
     WHERE confirmation_token_hash = $1 AND status = 'pending'`,
    [hashToken(token)],
  );
  return { ok: true as const, message: "You are confirmed. The morning briefing will come to this address." };
}

export async function unsubscribeSubscription(token: string) {
  if (!token) return { ok: false as const, message: "This unsubscribe link is missing or no longer works." };
  const result = await query(
    `UPDATE newsletter_subscribers
     SET status = 'unsubscribed', unsubscribed_at = now(), confirmation_token_hash = NULL
     WHERE confirmation_token_hash = $1 AND status <> 'unsubscribed'
     RETURNING email`,
    [hashToken(token)],
  );
  if (result.rowCount) return { ok: true as const, message: "You are unsubscribed and will not receive the briefing." };
  return { ok: false as const, message: "This unsubscribe link is missing, or the address is already unsubscribed." };
}
