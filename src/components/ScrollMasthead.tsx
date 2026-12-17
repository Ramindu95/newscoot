"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function ScrollMasthead({ children }: { children: ReactNode }) {
  const mastheadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const masthead = mastheadRef.current;
    if (!masthead) return;

    const publishHeight = () => {
      document.documentElement.style.setProperty("--masthead-height", `${masthead.offsetHeight}px`);
    };

    publishHeight();
    const observer = new ResizeObserver(publishHeight);
    observer.observe(masthead);
    return () => observer.disconnect();
  }, []);

  return <div ref={mastheadRef} className="masthead">{children}</div>;
}
