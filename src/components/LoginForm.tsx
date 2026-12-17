"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { destinationAfterLogin, type AccountRole } from "@/lib/login-destination";

type Mode = "sign-in" | "create";
type Account = { name: string; role: AccountRole };

export default function LoginForm({ nextPath }: { nextPath: string | null }) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!active || !response.ok) return;
        const payload = await response.json() as { user: Account };
        window.location.replace(destinationAfterLogin(payload.user.role, nextPath));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, [nextPath]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(mode === "create" ? "/api/account" : "/api/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { name, email, password } : { email, password }),
      });
      const payload = await response.json().catch(() => ({})) as { user?: Account; error?: string };
      if (!response.ok || !payload.user) {
        setError(payload.error ?? "Unable to sign in.");
        return;
      }
      window.location.assign(destinationAfterLogin(payload.user.role, nextPath));
    } catch {
      setError("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <span className="auth-kicker">{mode === "create" ? "Create account" : "Sign in"}</span>
        <h1>{mode === "create" ? "Join newscoot" : "Welcome back"}</h1>
        <p>
          {mode === "create"
            ? "Reader accounts use the same sign-in as the newsroom. Admin and editor accounts open the editorial dashboard."
            : "Use your reader, editor, or admin account. Admin and editor accounts open the editorial dashboard."}
        </p>
        {mode === "create" && (
          <label>
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required maxLength={80} />
          </label>
        )}
        <label>
          <span>Email address</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
        </label>
        <label>
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            required
            minLength={mode === "create" ? 12 : 1}
          />
        </label>
        {mode === "create" && <p className="auth-hint">Use at least 12 characters.</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !ready}>{busy ? "Please wait…" : mode === "create" ? "Create account" : "Sign in"}</button>
        <button
          type="button"
          className="auth-switch"
          onClick={() => {
            setMode(mode === "create" ? "sign-in" : "create");
            setError("");
          }}
        >
          {mode === "create" ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
        <Link href="/" className="auth-back">Back to site</Link>
      </form>
    </main>
  );
}
