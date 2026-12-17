import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import {
  clearAdminSessionCookie, createAdminSession, getAdminSession,
  hashSessionToken, readSessionTokens, setAdminSessionCookie, writeAdminAudit, type AdminSession,
} from "@/lib/admin-auth";
import { query } from "@/lib/db";
import { isStaffRole } from "@/lib/login-destination";

type CredentialRow = {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  role: AdminSession["role"];
  active: boolean;
  has_avatar: boolean;
  failed_login_attempts: number;
  locked_until: Date | null;
};

let dummyPasswordHash: Promise<string> | undefined;
function getDummyPasswordHash() {
  dummyPasswordHash ??= bcrypt.hash("dailykeeper-invalid-account-password", 12);
  return dummyPasswordHash;
}

export async function authenticateAccount(email: string, password: string): Promise<
  | { ok: true; user: AdminSession }
  | { ok: false; error: string; status: number }
> {
  const result = await query<CredentialRow>(
    `SELECT id, email, display_name, password_hash, role, active,
            (avatar IS NOT NULL) AS has_avatar,
            failed_login_attempts, locked_until
     FROM admin_users WHERE email = $1`,
    [email],
  );
  const user = result.rows[0];
  const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? await getDummyPasswordHash());
  const locked = Boolean(user?.locked_until && new Date(user.locked_until).getTime() > Date.now());

  if (!user || !user.active || !passwordMatches || locked) {
    if (user?.active && !locked) {
      await query(
        `UPDATE admin_users
         SET failed_login_attempts = failed_login_attempts + 1,
             locked_until = CASE
               WHEN failed_login_attempts + 1 >= 5 THEN now() + interval '15 minutes'
               ELSE locked_until
             END,
             updated_at = now()
         WHERE id = $1`,
        [user.id],
      );
    }
    return { ok: false, error: "Invalid email or password.", status: 401 };
  }

  await query("UPDATE admin_users SET failed_login_attempts = 0, locked_until = NULL, updated_at = now() WHERE id = $1", [user.id]);
  return {
    ok: true,
    user: { id: user.id, email: user.email, name: user.display_name, role: user.role, hasAvatar: user.has_avatar },
  };
}

export async function openAccountSession(userId: string, action: "login" | "register") {
  const session = await createAdminSession(userId);
  await writeAdminAudit(userId, action, "admin_user", userId);
  return session;
}

export function accountSessionResponse(user: AdminSession, session: { token: string; expiresAt: Date }, status = 200) {
  const response = NextResponse.json({
    user,
    expiresAt: session.expiresAt.toISOString(),
  }, { status, headers: { "Cache-Control": "no-store" } });
  setAdminSessionCookie(response, session.token, session.expiresAt);
  return response;
}

export function currentAccountResponse(user: AdminSession | null, staffOnly = false) {
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (staffOnly && !isStaffRole(user.role)) {
    return NextResponse.json({ error: "An editorial account is required." }, {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}

export async function closeAccountSession() {
  const user = await getAdminSession();
  for (const token of await readSessionTokens()) {
    await query("DELETE FROM admin_sessions WHERE token_hash = $1", [hashSessionToken(token)]);
  }
  if (user) await writeAdminAudit(user.id, "logout", "admin_user", user.id);
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  clearAdminSessionCookie(response);
  return response;
}
