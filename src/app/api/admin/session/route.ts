import { NextResponse } from "next/server";
import { z } from "zod";
import { accountSessionResponse, authenticateAccount, closeAccountSession, currentAccountResponse, openAccountSession } from "@/lib/account-session";
import { getAdminSession, isSameOriginRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
}).strict();

export async function GET() {
  return currentAccountResponse(await getAdminSession(), true);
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
  const parsed = credentialsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const authenticated = await authenticateAccount(parsed.data.email.toLowerCase(), parsed.data.password);
  if (!authenticated.ok) {
    return NextResponse.json({ error: authenticated.error }, {
      status: authenticated.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const session = await openAccountSession(authenticated.user.id, "login");
  return accountSessionResponse(authenticated.user, session);
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  return closeAccountSession();
}
