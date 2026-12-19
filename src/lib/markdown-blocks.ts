import type { Block } from "./data";

/**
 * Converts policy-style markdown into article blocks.
 *
 * - "## Heading"        -> h2 block (listed in the page navigation)
 * - "### Sub-heading"   -> bold paragraph
 * - "- item"            -> bulleted list block
 * - "1. item"           -> numbered list block
 * - "---"               -> skipped
 * - a line ending in two spaces is a hard break, so it becomes its own paragraph
 * - bare https:// addresses become links
 * - inline **bold** and [text](/path) pass through to the inline formatter
 */
function linkBareUrls(text: string) {
  return text.replace(/(^|[\s(])(https?:\/\/[^\s)]+)/g, (_match, lead: string, url: string) => `${lead}[${url}](${url})`);
}

export function markdownToBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let ordered = false;

  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    if (list.length) blocks.push(ordered ? { type: "list", items: list, ordered: true } : { type: "list", items: list });
    paragraph = [];
    list = [];
    ordered = false;
  };

  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    const hardBreak = raw.endsWith("  ");
    if (!line || line === "---") {
      flush();
    } else if (line.startsWith("### ")) {
      flush();
      blocks.push({ type: "p", text: `**${line.slice(4).trim()}**` });
    } else if (line.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("- ") || /^\d+\.\s+/.test(line)) {
      const isOrdered = !line.startsWith("- ");
      if (paragraph.length || (list.length && ordered !== isOrdered)) flush();
      ordered = isOrdered;
      list.push(linkBareUrls(line.replace(/^(-|\d+\.)\s+/, "").trim()));
    } else {
      if (list.length) flush();
      paragraph.push(linkBareUrls(line));
      if (hardBreak) flush();
    }
  }
  flush();
  return blocks;
}
