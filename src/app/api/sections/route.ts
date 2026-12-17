import { NextResponse } from "next/server";
import { getSections } from "@/lib/public-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sections = await getSections();
    return NextResponse.json({ sections }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Public sections API failed", error);
    return NextResponse.json({ error: "Unable to load sections." }, { status: 500 });
  }
}
