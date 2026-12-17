export const HOME_SLOTS = ["auto", "lead", "side", "today", "latest", "most_read"] as const;
export type HomeSlot = (typeof HOME_SLOTS)[number];

export function isHomeSlot(value: string | null | undefined): value is HomeSlot {
  return HOME_SLOTS.some((slot) => slot === value);
}

type Slotted = { slug: string; homeSlot?: HomeSlot };

export function arrangeHome<T extends Slotted>(stories: T[], todaySource: T[], options?: { respectSlots?: boolean }) {
  const respectSlots = options?.respectSlots ?? true;
  const slotOf = (story: T): HomeSlot => (respectSlots ? story.homeSlot ?? "auto" : "auto");
  const placed = new Set<string>();

  const lead = stories.find((story) => slotOf(story) === "lead") ?? stories.find((story) => slotOf(story) === "auto");
  if (lead) placed.add(lead.slug);

  const secondary: T[] = [];
  for (const wanted of ["side", "auto"] as const) {
    for (const story of stories) {
      if (secondary.length >= 2) break;
      if (slotOf(story) === wanted && !placed.has(story.slug)) {
        secondary.push(story);
        placed.add(story.slug);
      }
    }
  }

  const todayPinned = todaySource.filter((story) => slotOf(story) === "today" && story.slug !== lead?.slug);
  const pinnedToday = new Set(todayPinned.map((story) => story.slug));
  const todayRest = todaySource.filter((story) => story.slug !== lead?.slug && !pinnedToday.has(story.slug) && slotOf(story) !== "most_read");
  const today = [...todayPinned, ...todayRest].slice(0, 6);
  const shownToday = new Set(today.map((story) => story.slug));

  const latest: T[] = [];
  for (const story of stories) {
    if (placed.has(story.slug) || slotOf(story) === "most_read") continue;
    if (slotOf(story) === "today" && shownToday.has(story.slug)) continue;
    latest.push(story);
  }

  return { lead, secondary, latest, today };
}
