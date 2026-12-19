import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const result = await query(
      `SELECT id::text, email, subject, message, is_read, created_at
       FROM contact_messages ORDER BY created_at DESC LIMIT 200`,
    );
    return NextResponse.json({ messages: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin messages API failed", error);
    return NextResponse.json({ error: "Unable to load messages." }, { status: 500 });
  }
}
