import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { isStaffRole, type AccountRole } from "@/lib/login-destination";

export const ADMIN_SESSION_COOKIE = "dailykeeper_session";
const LEGACY_ADMIN_SESSION_COOKIE = "dailykeeper_admin_session";
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60;

type AdminSessionRow = {
  id: string;
  email: string;
  display_name: string;
  role: AccountRole;
  has_avatar: boolean;
};

export type AdminSession = {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  hasAvatar: boolean;
};

export type AdminAuthorization =
  | { ok: true; user: AdminSession }
  | { ok: false; response: NextResponse };

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createAdminSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_SECONDS * 1000);
  await query(
    "INSERT INTO admin_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [hashSessionToken(token), userId, expiresAt],
  );
  return { token, expiresAt };
}

export async function readSessionTokens() {
  const jar = await cookies();
  return [jar.get(ADMIN_SESSION_COOKIE)?.value, jar.get(LEGACY_ADMIN_SESSION_COOKIE)?.value].filter((token): token is string => Boolean(token));
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await readSessionTokens())[0];
  if (!token) return null;

  const result = await query<AdminSessionRow>(
    `SELECT u.id, u.email, u.display_name, u.role, (u.avatar IS NOT NULL) AS has_avatar
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active = true`,
    [hashSessionToken(token)],
  );
  const user = result.rows[0];
  return user ? { id: user.id, email: user.email, name: user.display_name, role: user.role, hasAvatar: user.has_avatar } : null;
}

const sessionCookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
};

export function setAdminSessionCookie(response: NextResponse, token: string, expiresAt: Date) {
  response.cookies.set(ADMIN_SESSION_COOKIE, token, { ...sessionCookieBase, path: "/", expires: expiresAt });
  response.cookies.set(LEGACY_ADMIN_SESSION_COOKIE, "", { ...sessionCookieBase, path: "/api/admin", expires: new Date(0) });
}

export function clearAdminSessionCookie(response: NextResponse) {
  response.cookies.set(ADMIN_SESSION_COOKIE, "", { ...sessionCookieBase, path: "/", expires: new Date(0) });
  response.cookies.set(LEGACY_ADMIN_SESSION_COOKIE, "", { ...sessionCookieBase, path: "/api/admin", expires: new Date(0) });
}

export function isSameOriginRequest(request: Request) {
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) return false;
  try {
    return new URL(source).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function authorizeAccount(
  request: Request,
  requireSameOrigin = false,
): Promise<AdminAuthorization> {
  if (requireSameOrigin && !isSameOriginRequest(request)) {
    return { ok: false, response: NextResponse.json({ error: "Invalid request origin." }, { status: 403 }) };
  }
  const user = await getAdminSession();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  return { ok: true, user };
}

export async function authorizeAdmin(
  request: Request,
  requireSameOrigin = false,
  requiredRole?: "admin",
): Promise<AdminAuthorization> {
  const auth = await authorizeAccount(request, requireSameOrigin);
  if (!auth.ok) return auth;
  if (!isStaffRole(auth.user.role)) {
    return { ok: false, response: NextResponse.json({ error: "An editorial account is required." }, { status: 403 }) };
  }
  if (requiredRole === "admin" && auth.user.role !== "admin") {
    return { ok: false, response: NextResponse.json({ error: "An admin account is required for this change." }, { status: 403 }) };
  }
  return auth;
}

export async function writeAdminAudit(
  userId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown> = {},
) {
  await query(
    `INSERT INTO admin_audit_log (user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [userId, action, entityType, entityId, JSON.stringify(details)],
  );
}
