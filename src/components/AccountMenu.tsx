"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isStaffRole, type AccountRole } from "@/lib/login-destination";

type Account = { name: string; role: AccountRole };

export default function AccountMenu() {
  const [user, setUser] = useState<Account | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (!response.ok) {
          setUser(null);
          return;
        }
        const payload = await response.json() as { user: Account };
        setUser(payload.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => { active = false; };
  }, []);

  async function signOut() {
    await fetch("/api/session", { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
    window.location.href = "/";
  }

  if (!user) {
    return <Link href="/login" className="icon-btn account-link">Sign in</Link>;
  }

  const staff = isStaffRole(user.role);
  return (
    <details className="account-menu">
      <summary>
        <span>{user.name}</span>
      </summary>
      <div className="account-menu-panel">
        {staff && <Link href="/admin">Editorial dashboard</Link>}
        <Link href="/account">Account</Link>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    </details>
  );
}
