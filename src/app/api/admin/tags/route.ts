import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-auth";
import { listTagGroups } from "@/lib/story-tags";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  try {
    const tags = await listTagGroups();
    return NextResponse.json({ tags }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin tag API failed", error);
    return NextResponse.json({ error: "Unable to load tags." }, { status: 500 });
  }
}
