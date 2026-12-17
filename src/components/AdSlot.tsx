import { adsEnabled } from "@/lib/site-settings";

// Reserves space so the page doesn't jump when ads load.
// Replace the inner text with your AdSense <ins> tag later.
export default async function AdSlot({ size }: { size: "leaderboard" | "in-feed" }) {
  if (!(await adsEnabled())) return null;
  return (
    <div className={size === "in-feed" ? "ad tall" : "ad"} aria-label="Advertisement">
      Advertisement ({size === "in-feed" ? "300×250" : "728×90"} slot)
    </div>
  );
}
