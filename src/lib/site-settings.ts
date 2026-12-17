import { unstable_cache } from "next/cache";
import { query } from "@/lib/db";

export function adsEnabledFromValue(value: string | null | undefined) {
  return value !== "false";
}

const loadAdsEnabled = unstable_cache(async () => {
  const result = await query<{ value: string }>("SELECT value FROM site_settings WHERE key = 'ads_enabled'");
  return adsEnabledFromValue(result.rows[0]?.value);
}, ["ads-enabled"], { tags: ["site-settings"] });

export function adsEnabled() {
  return loadAdsEnabled();
}
