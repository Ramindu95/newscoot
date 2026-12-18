import type { CSSProperties } from "react";

const KNOWN_SECTIONS = new Set(["news", "sport", "business", "crypto", "fashion", "blog"]);

const PALETTE = ["#1d4ed8", "#0e9f6e", "#b45309", "#7c3aed", "#db2777", "#0f766e", "#be123c", "#0369a1"];

export function sectionAccent(slug: string): CSSProperties | undefined {
  if (KNOWN_SECTIONS.has(slug)) return undefined;
  let hash = 0;
  for (const char of slug) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return { "--c": PALETTE[hash % PALETTE.length] } as CSSProperties;
}
