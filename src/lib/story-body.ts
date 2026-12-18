import type { Block, FaqItem } from "@/lib/data";

const numberedHeading = /^\*?\s*\d+\.\s+(.+?)\s*\*?$/;
const markdownHeading = /^#{1,3}\s+(.+)$/;
const imageMarker = /^\*?\s*Image\s+\d+[^*]*\*?\s*(?:—|-|:)\s*(.+?)\s*$/i;
const imageMarkerAlt = /^\*Image\s+\d+[^*]*\*\s*$/i;
const mediaIdMarker = /^\[\[media:(\d+)(?:\|([^\]]*))?\]\]$/i;
const faqQuestion = /^\*?\s*Q:\s*(.+?)\s*\*?$/i;
const faqAnswer = /^\*?\s*A:\s*(.+?)\s*\*?$/i;
const quoteLine = /^>\s+(.+)$/;
const listLine = /^[-*]\s+(.+)$/;
const tableSeparator = /^\|?[\s-:|]+\|?$/;

function stripStars(value: string) {
  return value.replace(/^\*+\s*/, "").replace(/\s*\*+$/, "").trim();
}

function splitTableRow(line: string) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  if (line.includes("|")) return trimmed.split("|").map((cell) => cell.trim());
  if (line.includes("\t")) return trimmed.split("\t").map((cell) => cell.trim());
  return null;
}

function isTableBlock(lines: string[]) {
  if (lines.length < 2) return false;
  const first = splitTableRow(lines[0] ?? "");
  if (!first || first.length < 2) return false;
  const second = lines[1] ?? "";
  if (tableSeparator.test(second.trim())) return true;
  const secondCells = splitTableRow(second);
  return Boolean(secondCells && secondCells.length === first.length);
}

function parseTable(lines: string[]): Extract<Block, { type: "table" }> | null {
  const usable = [...lines];
  if (usable[1] && tableSeparator.test(usable[1].trim())) usable.splice(1, 1);
  const rows = usable.map((line) => splitTableRow(line)).filter((row): row is string[] => Boolean(row && row.length));
  if (rows.length < 2) return null;
  const headers = rows[0] ?? [];
  const body = rows.slice(1).map((row) => {
    if (row.length === headers.length) return row;
    if (row.length > headers.length) return row.slice(0, headers.length);
    return [...row, ...Array(headers.length - row.length).fill("")];
  });
  return { type: "table", headers, rows: body };
}

function parseImageMeta(raw: string) {
  const text = stripStars(raw).replace(/^Publicly Usable:\s*/i, "").trim();
  const parts = text.split(/\.\s+/);
  const alt = (parts[0] || text).trim();
  return {
    alt: alt.slice(0, 500),
    caption: text.slice(0, 500),
  };
}

function flushParagraph(buffer: string[], blocks: Block[]) {
  const text = buffer.join("\n").trim();
  buffer.length = 0;
  if (!text) return;
  blocks.push({ type: "p", text });
}

function flushList(items: string[], blocks: Block[]) {
  if (!items.length) return;
  blocks.push({ type: "list", items: [...items] });
  items.length = 0;
}

function flushFaq(items: FaqItem[], blocks: Block[]) {
  if (!items.length) return;
  blocks.push({ type: "faq", items: [...items] });
  items.length = 0;
}

export function parseStoryBody(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  const paragraph: string[] = [];
  const listItems: string[] = [];
  const faqItems: FaqItem[] = [];
  let pendingQuestion: string | null = null;
  let i = 0;

  const endOpen = (options?: { keepFaq?: boolean }) => {
    flushParagraph(paragraph, blocks);
    flushList(listItems, blocks);
    if (options?.keepFaq) return;
    if (pendingQuestion) {
      faqItems.push({ question: pendingQuestion, answer: "" });
      pendingQuestion = null;
    }
    flushFaq(faqItems, blocks);
  };

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      // Keep FAQ items grouped across blank lines between Q/A pairs.
      endOpen({ keepFaq: Boolean(faqItems.length || pendingQuestion) });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("[Advertisement") || trimmed.startsWith("---")) {
      endOpen();
      i += 1;
      continue;
    }

    const mediaMatch = trimmed.match(mediaIdMarker);
    if (mediaMatch) {
      endOpen();
      const meta = (mediaMatch[2] ?? "").split("|").map((part) => part.trim());
      blocks.push({
        type: "image",
        mediaId: Number(mediaMatch[1]),
        alt: meta[0] || undefined,
        caption: meta[1] || undefined,
        credit: meta[2] || undefined,
      });
      i += 1;
      continue;
    }

    const imageMatch = trimmed.match(imageMarker);
    if (imageMatch || imageMarkerAlt.test(trimmed)) {
      endOpen();
      const meta = parseImageMeta(imageMatch?.[1] ?? trimmed.replace(/^\*|\*$/g, ""));
      blocks.push({
        type: "image",
        mediaId: 0,
        alt: meta.alt,
        caption: meta.caption,
      });
      i += 1;
      continue;
    }

    const tableLines: string[] = [];
    while (i < lines.length) {
      const candidate = (lines[i] ?? "").trim();
      if (!candidate) break;
      if (!splitTableRow(candidate) && !tableSeparator.test(candidate)) break;
      tableLines.push(candidate);
      i += 1;
    }
    if (isTableBlock(tableLines)) {
      endOpen();
      const table = parseTable(tableLines);
      if (table) blocks.push(table);
      continue;
    }
    if (tableLines.length) {
      // Not a table; rewind and treat normally.
      i -= tableLines.length;
    }

    const headingMatch = trimmed.match(markdownHeading) || trimmed.match(numberedHeading);
    if (headingMatch && !trimmed.includes("|")) {
      endOpen();
      const text = stripStars(headingMatch[1] ?? "").replace(/^\d+\.\s+/, "").trim();
      if (text) blocks.push({ type: "h2", text });
      i += 1;
      continue;
    }

    const questionMatch = trimmed.match(faqQuestion);
    if (questionMatch) {
      flushParagraph(paragraph, blocks);
      flushList(listItems, blocks);
      if (pendingQuestion) faqItems.push({ question: pendingQuestion, answer: "" });
      pendingQuestion = stripStars(questionMatch[1] ?? "");
      i += 1;
      continue;
    }

    const answerMatch = trimmed.match(faqAnswer);
    if (answerMatch) {
      flushParagraph(paragraph, blocks);
      flushList(listItems, blocks);
      const answer = stripStars(answerMatch[1] ?? "");
      if (pendingQuestion) {
        faqItems.push({ question: pendingQuestion, answer });
        pendingQuestion = null;
      } else {
        faqItems.push({ question: "Question", answer });
      }
      i += 1;
      continue;
    }

    const quoteMatch = trimmed.match(quoteLine);
    if (quoteMatch) {
      endOpen();
      const rawQuote = quoteMatch[1] ?? "";
      const splitAt = rawQuote.lastIndexOf(" | ");
      if (splitAt > 0) {
        blocks.push({ type: "quote", text: rawQuote.slice(0, splitAt).trim(), cite: rawQuote.slice(splitAt + 3).trim() });
      } else {
        blocks.push({ type: "quote", text: rawQuote.trim() });
      }
      i += 1;
      continue;
    }

    const bullet = trimmed.match(listLine);
    if (bullet) {
      flushParagraph(paragraph, blocks);
      flushFaq(faqItems, blocks);
      pendingQuestion = null;
      listItems.push(stripStars(bullet[1] ?? ""));
      i += 1;
      continue;
    }

    if (listItems.length) flushList(listItems, blocks);
    // Leaving FAQ mode for ordinary paragraph copy.
    if (faqItems.length || pendingQuestion) endOpen();
    paragraph.push(stripStars(trimmed));
    i += 1;
  }

  endOpen();
  return blocks.filter((block) => {
    if (block.type === "image") return true;
    if (block.type === "faq") return block.items.some((item) => item.question && item.answer);
    if (block.type === "table") return block.headers.length > 0 && block.rows.length > 0;
    if (block.type === "list") return block.items.length > 0;
    return Boolean("text" in block && block.text.trim());
  });
}

export function assignBodyImages(body: Block[], mediaIds: number[]) {
  if (!mediaIds.length) return body;
  let index = 0;
  return body.map((block) => {
    if (block.type !== "image") return block;
    if (block.mediaId > 0) return block;
    const mediaId = mediaIds[index];
    index += 1;
    if (!mediaId) return block;
    return { ...block, mediaId };
  });
}
