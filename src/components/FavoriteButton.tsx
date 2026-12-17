"use client";

import { useEffect, useState } from "react";
import { FiHeart } from "react-icons/fi";

export default function FavoriteButton({ storySlug }: { storySlug: string }) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/favorites?story=${encodeURIComponent(storySlug)}`, { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (!response.ok) {
          setSaved(false);
          return;
        }
        const payload = await response.json() as { saved?: boolean };
        setSaved(Boolean(payload.saved));
      })
      .catch(() => {
        if (active) setSaved(false);
      });
    return () => { active = false; };
  }, [storySlug]);

  async function toggle() {
    if (saved === null || busy) return;
    setBusy(true);
    try {
      const response = await fetch(saved ? `/api/favorites?story=${encodeURIComponent(storySlug)}` : "/api/favorites", {
        method: saved ? "DELETE" : "POST",
        credentials: "same-origin",
        headers: saved ? undefined : { "Content-Type": "application/json" },
        body: saved ? undefined : JSON.stringify({ storySlug }),
      });
      if (response.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(`/article/${storySlug}`)}`;
        return;
      }
      if (!response.ok) return;
      const payload = await response.json() as { saved?: boolean };
      setSaved(Boolean(payload.saved));
    } catch {
      setSaved(saved);
    } finally {
      setBusy(false);
    }
  }

  const label = saved ? "Remove from favorites" : "Save to favorites";
  return (
    <button
      type="button"
      className={`favorite-btn${saved ? " is-saved" : ""}`}
      aria-pressed={Boolean(saved)}
      aria-label={label}
      title={saved ? "Saved" : "Save"}
      disabled={busy || saved === null}
      onClick={toggle}
    >
      <FiHeart aria-hidden="true" />
    </button>
  );
}
