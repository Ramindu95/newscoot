"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import FavoritesList from "@/components/FavoritesList";
import { isStaffRole, type AccountRole } from "@/lib/login-destination";

type Account = { id: string; email: string; name: string; role: AccountRole; hasAvatar: boolean };

export default function AccountSettings() {
  const [user, setUser] = useState<Account | null | undefined>(undefined);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [pictureName, setPictureName] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/session", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          window.location.replace("/login?next=/account");
          return;
        }
        if (!response.ok) throw new Error("Unable to load the account.");
        const payload = await response.json() as { user: Account };
        setUser(payload.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => { active = false; };
  }, []);

  async function uploadAvatar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    if (!(file instanceof File) || file.size < 1) {
      setMessage("Choose a profile picture.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/account/avatar", { method: "POST", credentials: "same-origin", body });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setMessage(payload.error ?? "Unable to save the profile picture.");
        return;
      }
      setUser((current) => current ? { ...current, hasAvatar: true } : current);
      setAvatarVersion((current) => current + 1);
      event.currentTarget.reset();
      setPictureName("");
      setMessage("Profile picture updated.");
    } catch {
      setMessage("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account/avatar", { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) {
        setMessage("Unable to remove the profile picture.");
        return;
      }
      setUser((current) => current ? { ...current, hasAvatar: false } : current);
      setMessage("Profile picture removed.");
    } catch {
      setMessage("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setMessage(payload.error ?? "Unable to change the password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated.");
    } catch {
      setMessage("Unable to reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/session", { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
    window.location.href = "/";
  }

  if (user === undefined) {
    return <main className="auth-page"><p className="muted">Loading account…</p></main>;
  }
  if (!user) {
    return <main className="auth-page"><p className="muted">Unable to load this account.</p></main>;
  }

  const saved = message === "Password updated." || message === "Profile picture updated." || message === "Profile picture removed.";

  return (
    <main className="profile-page">
      <section className="profile-column" aria-labelledby="profile-title">
        <h2 className="sec" id="profile-title">Account</h2>
        <div className="profile-panel">
          <div className="profile-identity">
            {user.hasAvatar ? <img src={`/api/avatars/${user.id}?v=${avatarVersion}`} alt="" width={72} height={72} /> : <span aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>}
            <div>
              <h3>{user.name}</h3>
              <p>{user.email}</p>
            </div>
          </div>
          <p className="profile-hint">Role: {user.role}. Your name and picture appear on comments you post while signed in.</p>
          <form className="profile-picture" onSubmit={uploadAvatar}>
            <label className="profile-file">
              <span>{pictureName || "Choose picture"}</span>
              <input
                type="file"
                name="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={(event) => setPictureName(event.target.files?.[0]?.name ?? "")}
              />
            </label>
            <div className="profile-actions">
              <button className="profile-primary" type="submit" disabled={busy}>Save picture</button>
              {user.hasAvatar && <button type="button" className="profile-ghost" onClick={removeAvatar}>Remove picture</button>}
            </div>
          </form>
          {isStaffRole(user.role) && <Link href="/admin" className="profile-primary">Open editorial dashboard</Link>}
          <form className="profile-password" onSubmit={changePassword}>
            <h3>Change password</h3>
            <label>
              <span>Current password</span>
              <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
            </label>
            <label>
              <span>New password</span>
              <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" minLength={12} required />
            </label>
            <button className="profile-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Update password"}</button>
          </form>
          {message && <p className={saved ? "auth-ok" : "auth-error"} role="status">{message}</p>}
          <button type="button" className="profile-ghost" onClick={signOut}>Sign out</button>
        </div>
      </section>
      <FavoritesList />
    </main>
  );
}
