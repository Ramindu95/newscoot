import type { CSSProperties } from "react";

const KNOWN_SECTIONS = new Set(["news", "sport", "business", "crypto", "fashion", "blog"]);

const PALETTE = ["#1d4ed8", "#0e9f6e", "#b45309", "#7c3aed", "#db2777", "#0f766e", "#be123c", "#0369a1"];

export function sectionAccent(slug: string): CSSProperties | undefined {
  if (KNOWN_SECTIONS.has(slug)) return undefined;
  let hash = 0;
  for (const char of slug) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return { "--c": PALETTE[hash % PALETTE.length] } as CSSProperties;
}

const SECTION_DESCRIPTIONS: Record<string, string> = {
  news: "Breaking news and the day's most important stories, explained clearly and kept up to date.",
  sport: "Sport news, results, analysis and previews from the biggest competitions.",
  business: "Business news on companies, markets, the economy and the people shaping them.",
  crypto: "Cryptocurrency news, market moves, regulation and blockchain technology, explained without the hype.",
  blog: "Explainers, guides and longer reads from the newscoot team.",
  tech: "Technology news, product launches, AI, gadgets and the companies building the future.",
  fashion: "Fashion news, trends, designers and style coverage.",
  finance: "Personal finance, investing, markets and money news to help you make informed decisions.",
  world: "International news and analysis from around the world.",
  science: "Science news and discoveries, from space and climate to health and research.",
  entertainment: "Entertainment news on film, TV, music, celebrities and culture.",
  lifestyle: "Lifestyle stories on health, travel, food, home and wellbeing.",
  gaming: "Gaming news, reviews, releases and industry coverage.",
};

export function sectionDescription(slug: string, name: string) {
  return SECTION_DESCRIPTIONS[slug] ?? `The latest ${name.toLowerCase()} stories, analysis and explainers from newscoot.`;
}
