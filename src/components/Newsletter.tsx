"use client";

import { useState } from "react";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [confirmUrl, setConfirmUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true);
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      setConfirmUrl(response.ok && typeof result.confirmUrl === "string" ? result.confirmUrl : "");
      setMessage(response.ok ? result.message : result.error ?? "Unable to subscribe right now.");
    } catch {
      setMessage("Unable to subscribe right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="news-letter" aria-label="Newsletter">
      <div>
        <h2>One email, every morning</h2>
        <p>The day’s top stories in five minutes. Unsubscribe any time.</p>
      </div>
      <div className="signup">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-label="Email address"
          autoComplete="email"
        />
        <button type="button" onClick={join} disabled={busy}>
          {busy ? "Sending…" : "Subscribe"}
        </button>
        <p className="ok" role="status">
          {message}{" "}
          {confirmUrl && <a href={confirmUrl}>Open the confirmation link</a>}
        </p>
      </div>
    </section>
  );
}
