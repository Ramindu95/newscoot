import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { authorizeAdmin, writeAdminAudit } from "@/lib/admin-auth";
import { adsEnabledFromValue } from "@/lib/site-settings";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  adsEnabled: z.boolean(),
}).strict();

async function readAdsEnabled() {
  const result = await query<{ value: string }>("SELECT value FROM site_settings WHERE key = 'ads_enabled'");
  return adsEnabledFromValue(result.rows[0]?.value);
}

export async function GET(request: Request) {
  const auth = await authorizeAdmin(request);
  if (!auth.ok) return auth.response;
  const enabled = await readAdsEnabled();
  return NextResponse.json({ adsEnabled: enabled }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const auth = await authorizeAdmin(request, true, "admin");
  if (!auth.ok) return auth.response;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = settingsSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Choose whether advertisements are shown." }, { status: 400 });

  const value = parsed.data.adsEnabled ? "true" : "false";
  await query(
    `INSERT INTO site_settings (key, value) VALUES ('ads_enabled', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [value],
  );
  await writeAdminAudit(auth.user.id, "update", "site_settings", "ads_enabled", { adsEnabled: parsed.data.adsEnabled });
  revalidateTag("site-settings");
  revalidatePath("/", "layout");
  return NextResponse.json({ adsEnabled: parsed.data.adsEnabled }, { headers: { "Cache-Control": "no-store" } });
}
