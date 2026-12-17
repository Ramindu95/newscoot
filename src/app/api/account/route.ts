import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { accountSessionResponse, openAccountSession } from "@/lib/account-session";
import { isSameOriginRequest, type AdminSession } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
}).strict();

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = registerSchema.safeParse(rawBody);
  const passwordBytes = parsed.success ? Buffer.byteLength(parsed.data.password, "utf8") : 0;
  if (!parsed.success || passwordBytes < 12 || passwordBytes > 72) {
    return NextResponse.json({ error: "Enter your name, email, and a password of 12 to 72 characters." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const name = parsed.data.name.replace(/\s+/g, " ");
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  try {
    const created = await query<{ id: string; email: string; display_name: string }>(
      `INSERT INTO admin_users (email, display_name, password_hash, role)
       VALUES ($1, $2, $3, 'reader')
       RETURNING id, email, display_name`,
      [email, name, passwordHash],
    );
    const row = created.rows[0];
    const user: AdminSession = { id: row.id, email: row.email, name: row.display_name, role: "reader", hasAvatar: false };
    const session = await openAccountSession(user.id, "register");
    return accountSessionResponse(user, session, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    throw error;
  }
}
