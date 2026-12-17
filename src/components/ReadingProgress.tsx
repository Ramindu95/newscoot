"use client";

import { useEffect, useRef } from "react";

export default function ReadingProgress({ storySlug }: { storySlug?: string }) {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let max = 0;

    function measure() {
      max = document.documentElement.scrollHeight - window.innerHeight;
    }

    function paint() {
      frame = 0;
      const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${ratio})`;
    }

    function update() {
      if (frame) return;
      frame = window.requestAnimationFrame(paint);
    }

    measure();
    paint();
    const observer = new ResizeObserver(() => {
      measure();
      update();
    });
    observer.observe(document.documentElement);
    window.addEventListener("scroll", update, { passive: true });
    if (storySlug) {
      const key = `dailykeeper-view:${storySlug}`;
      let seen = false;
      try {
        seen = sessionStorage.getItem(key) === "1";
        if (!seen) sessionStorage.setItem(key, "1");
      } catch {}
      if (!seen) {
        void fetch(`/api/views/${encodeURIComponent(storySlug)}`, { method: "POST", keepalive: true });
      }
    }
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [storySlug]);

  return (
    <div className="progress" aria-hidden="true">
      <div ref={bar} />
    </div>
  );
}
