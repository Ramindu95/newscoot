import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { contactSchema } from "@/lib/contact";
import { query } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/mail";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PER_EMAIL_PER_HOUR = 3;
const ALL_PER_HOUR = 60;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  }
  const { subject, message, website } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  // Bots fill the hidden field. Pretend it worked and keep nothing.
  if (website) return NextResponse.json({ message: "Thanks. Your message has been sent." }, { status: 200 });

  try {
    const recent = await query<{ by_email: string; total: string }>(
      `SELECT count(*) FILTER (WHERE email = $1) AS by_email, count(*) AS total
       FROM contact_messages WHERE created_at > now() - interval '1 hour'`,
      [email],
    );
    const counts = recent.rows[0];
    if (Number(counts?.by_email ?? 0) >= PER_EMAIL_PER_HOUR || Number(counts?.total ?? 0) >= ALL_PER_HOUR) {
      return NextResponse.json({ error: "You have sent several messages recently. Please try again later." }, { status: 429 });
    }

    const saved = await query<{ id: string }>(
      "INSERT INTO contact_messages (email, subject, message) VALUES ($1, $2, $3) RETURNING id",
      [email, subject, message],
    );
    const id = saved.rows[0]?.id;

    try {
      const delivery = await sendTransactionalEmail({
        to: SITE.contactEmail,
        replyTo: email,
        subject: `[Contact] ${subject}`,
        text: [`From: ${email}`, `Subject: ${subject}`, "", message].join("\n"),
      });
      if (delivery === "sent" && id) await query("UPDATE contact_messages SET emailed = true WHERE id = $1", [id]);
    } catch (error) {
      // The message is already stored, so the visitor's message is not lost.
      console.error("Contact email failed", error);
    }

    return NextResponse.json({ message: "Thanks. Your message has been sent. We will reply to your email address." }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Contact message failed", error);
    return NextResponse.json({ error: "We could not send your message right now. Please try again in a few minutes." }, { status: 500 });
  }
}
