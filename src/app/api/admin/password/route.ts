import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAccount, writeAdminAudit } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
}).strict();

export async function POST(request: Request) {
  const auth = await authorizeAccount(request, true);
  if (!auth.ok) return auth.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = passwordSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Use your current password and a new password of at least 12 characters." }, { status: 400 });
  }

  const current = await query<{ password_hash: string }>("SELECT password_hash FROM admin_users WHERE id = $1 AND active = true", [auth.user.id]);
  const hash = current.rows[0]?.password_hash;
  if (!hash || !(await bcrypt.compare(parsed.data.currentPassword, hash))) {
    return NextResponse.json({ error: "The current password is incorrect." }, { status: 401 });
  }

  const nextHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await query("UPDATE admin_users SET password_hash = $1, updated_at = now() WHERE id = $2", [nextHash, auth.user.id]);
  await writeAdminAudit(auth.user.id, "change_password", "admin_user", auth.user.id);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
