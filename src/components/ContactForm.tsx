"use client";

import { FormEvent, useState } from "react";
import { CONTACT_LIMITS } from "@/lib/contact";

export default function ContactForm() {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, subject, message, website }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok) {
        setStatus({ ok: true, text: result.message ?? "Thanks. Your message has been sent." });
        setSubject("");
        setMessage("");
      } else {
        setStatus({ ok: false, text: result.error ?? "We could not send your message. Please try again." });
      }
    } catch {
      setStatus({ ok: false, text: "We could not send your message. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      <label>
        Your email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={254}
          required
        />
      </label>
      <label>
        Subject
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="What is this about?"
          maxLength={CONTACT_LIMITS.subject}
          required
        />
      </label>
      <label>
        Message
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write your message here"
          rows={8}
          maxLength={CONTACT_LIMITS.message}
          required
        />
      </label>
      <div className="contact-hp" aria-hidden="true">
        <label>
          Leave this field empty
          <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
      <p className={status ? (status.ok ? "contact-ok" : "contact-error") : undefined} role="status" aria-live="polite">
        {status?.text}
      </p>
    </form>
  );
}
