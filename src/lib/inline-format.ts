export type TextSize = "small" | "large" | "xlarge";

export type InlineNode =
  | string
  | { type: "bold" | "italic" | "underline" | "highlight"; children: InlineNode[] }
  | { type: "size"; size: TextSize; children: InlineNode[] }
  | { type: "link"; href: string; children: InlineNode[] };

type Rule = {
  type: "bold" | "italic" | "underline" | "highlight" | "size" | "link";
  pattern: RegExp;
};

// Size markers use ":" rather than "|" so a formatted line is never mistaken for a table row.
const rules: Rule[] = [
  { type: "link", pattern: /\[([^\]\n]+)\]\(([^)\s]+)\)/ },
  { type: "size", pattern: /\{\{(small|large|xlarge):([^{}]+?)\}\}/ },
  { type: "bold", pattern: /\*\*(?=\S)([\s\S]*?\S)\*\*/ },
  { type: "underline", pattern: /\+\+(?=\S)([\s\S]*?\S)\+\+/ },
  { type: "highlight", pattern: /==(?=\S)([\s\S]*?\S)==/ },
  { type: "italic", pattern: /(?<!\w)_(?=\S)([^_\n]*?\S)_(?!\w)/ },
];

export function safeHref(raw: string) {
  const href = raw.trim();
  if (/^https?:\/\/[^\s]+$/i.test(href)) return href;
  if (/^mailto:[^\s]+$/i.test(href)) return href;
  if (/^\/(?!\/)[^\s]*$/.test(href)) return href;
  return null;
}

export function parseInline(text: string, depth = 0): InlineNode[] {
  if (!text) return [];
  if (depth > 6) return [text];
  const nodes: InlineNode[] = [];
  let rest = text;
  while (rest) {
    let best: { rule: Rule; match: RegExpExecArray } | null = null;
    for (const rule of rules) {
      const match = rule.pattern.exec(rest);
      if (match && (!best || match.index < best.match.index)) best = { rule, match };
    }
    if (!best) {
      nodes.push(rest);
      break;
    }
    const { rule, match } = best;
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    if (rule.type === "link") {
      const href = safeHref(match[2] ?? "");
      if (href) nodes.push({ type: "link", href, children: parseInline(match[1] ?? "", depth + 1) });
      else nodes.push(match[0]);
    } else if (rule.type === "size") {
      nodes.push({ type: "size", size: match[1] as TextSize, children: parseInline(match[2] ?? "", depth + 1) });
    } else {
      nodes.push({ type: rule.type, children: parseInline(match[1] ?? "", depth + 1) });
    }
    rest = rest.slice(match.index + match[0].length);
  }
  return nodes;
}

function plain(nodes: InlineNode[]): string {
  return nodes.map((node) => (typeof node === "string" ? node : plain(node.children))).join("");
}

/** Text without formatting markers, for search, SEO, feeds, and reading time. */
export function stripInlineFormat(text: string) {
  return plain(parseInline(text));
}
