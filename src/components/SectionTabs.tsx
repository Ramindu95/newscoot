"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sectionAccent } from "@/lib/sections";

type SectionLink = { slug: string; name: string };

export default function SectionTabs({ sections, menuTools }: { sections: SectionLink[]; menuTools?: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const sectionNavRef = useRef<HTMLDivElement>(null);
  const items = [{ slug: "", name: "All" }, ...sections];

  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      if (!sectionNavRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div ref={sectionNavRef} className="section-nav">
      <button
        type="button"
        className="menu-toggle"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="section-links"
        aria-label={open ? "Close sections menu" : "Open sections menu"}
        title={open ? "Close sections menu" : "Open sections menu"}
      >
        <span aria-hidden="true">{open ? "×" : "☰"}</span>
      </button>
      <nav id="section-links" className={`tabs ${open ? "open" : ""}`} aria-label="Sections">
      {items.map((item) => {
        const href = item.slug ? `/${item.slug}` : "/";
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={item.slug ? `c-${item.slug}` : undefined}
            style={item.slug ? sectionAccent(item.slug) : undefined}
          >
            {item.slug && <span className="dot" />}
            {item.name}
          </Link>
        );
      })}
        {menuTools ? <div className="menu-tools">{menuTools}</div> : null}
      </nav>
    </div>
  );
}
