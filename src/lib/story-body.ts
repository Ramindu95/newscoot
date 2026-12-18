import type { Block, FaqItem } from "@/lib/data";
import { stripInlineFormat } from "@/lib/inline-format";

const numberedHeading = /^\*?\s*\d+\.\s+(.+?)\s*\*?$/;
const markdownHeading = /^#{1,3}\s+(.+)$/;
const imageLabel = /^(?:\*\s*Image\s+\d+\b|Image\s+\d+\b(?=[^.]*:))(.*)$/i;
const mediaMarker = /^\[\[media:([^|\]]*)(?:\|([^\]]*))?\]\]$/i;
const placeholderMeta = /^(alt text\b.*|caption|optional caption|credit|photo credit|describe the image)$/i;
const faqQuestion = /^\*?\s*Q:\s*(.+?)\s*\*?$/i;
const faqAnswer = /^\*?\s*A:\s*(.+?)\s*\*?$/i;
const quoteLine = /^>\s+(.+)$/;
const listLine = /^[-*]\s+(.+)$/;
const tableSeparator = /^\|?[\s-:|]+\|?$/;

// Only a single-star wrapper (template labels like "*Comparison Tables*") is removed,
// so "**bold**" formatting at the start or end of a line survives.
function stripStars(value: string) {
  const text = value.trim();
  const wrapped = text.match(/^\*(?!\*)([\s\S]*?[^*])\*$/);
  return (wrapped ? wrapped[1] : text).trim();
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

function imageNote(rest: string) {
  return rest
    .replace(/[*_]/g, " ")
    .replace(/\(optional\)/gi, " ")
    .replace(/^[\s—–:-]*/, "")
    .replace(/^Publicly Usable\s*:?/i, "")
    .replace(/^[\s—–:-]*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function metaValue(value: string | undefined) {
  const text = (value ?? "").trim();
  return text && !placeholderMeta.test(text) ? text.slice(0, 500) : undefined;
}

export function mediaMarkerId(token: string) {
  return /^\d+$/.test(token.trim()) ? Number(token.trim()) : 0;
}

function imageFromMarker(match: RegExpMatchArray, note = ""): Extract<Block, { type: "image" }> {
  const meta = (match[2] ?? "").split("|");
  return {
    type: "image",
    mediaId: mediaMarkerId(match[1] ?? ""),
    alt: metaValue(meta[0]) ?? (note.slice(0, 500) || undefined),
    caption: metaValue(meta[1]),
    credit: metaValue(meta[2]),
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

    const mediaMatch = trimmed.match(mediaMarker);
    if (mediaMatch) {
      endOpen();
      blocks.push(imageFromMarker(mediaMatch));
      i += 1;
      continue;
    }

    // "*Image N — Publicly Usable:*" + editor note + optional [[media:…]] marker form one image slot.
    // The note is for editors only and never published as article text.
    const label = trimmed.match(imageLabel);
    if (label) {
      endOpen();
      const noteParts = [imageNote(label[1] ?? "")];
      let marker: RegExpMatchArray | null = null;
      i += 1;
      while (i < lines.length) {
        const next = (lines[i] ?? "").trim();
        if (!next) {
          let ahead = i;
          while (ahead < lines.length && !(lines[ahead] ?? "").trim()) ahead += 1;
          if (mediaMarker.test((lines[ahead] ?? "").trim())) {
            i = ahead;
            continue;
          }
          break;
        }
        const nextMarker = next.match(mediaMarker);
        if (nextMarker) {
          marker = nextMarker;
          i += 1;
          break;
        }
        if (imageLabel.test(next)) break;
        noteParts.push(next.replace(/^\[(.*)\]$/, "$1").trim());
        i += 1;
      }
      const note = noteParts.filter(Boolean).join(" ");
      blocks.push(marker ? imageFromMarker(marker, note) : { type: "image", mediaId: 0, alt: note.slice(0, 500) || undefined });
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
      if (text) blocks.push({ type: "h2", text: stripInlineFormat(text) });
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

export type BodyImageSlot = {
  label: string;
  /** Line holding the [[media:…]] marker, or -1 when the slot only has an "Image N" label. */
  markerLine: number;
  /** Where a new marker line goes when markerLine is -1. */
  insertAt: number;
  mediaId: number;
  alt: string;
  caption: string;
  credit: string;
  note: string;
};

function editableMeta(value: string | undefined) {
  const text = value ?? "";
  return text.trim() && !placeholderMeta.test(text.trim()) ? text : "";
}

function markerFields(match: RegExpMatchArray) {
  const meta = (match[2] ?? "").split("|");
  return {
    mediaId: mediaMarkerId(match[1] ?? ""),
    alt: editableMeta(meta[0]),
    caption: editableMeta(meta[1]),
    credit: editableMeta(meta[2]),
  };
}

export function bodyImageSlots(raw: string): BodyImageSlot[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const slots: BodyImageSlot[] = [];
  let i = 0;
  while (i < lines.length) {
    const trimmed = (lines[i] ?? "").trim();
    const marker = trimmed.match(mediaMarker);
    if (marker) {
      slots.push({ label: `Image ${slots.length + 1}`, markerLine: i, insertAt: i, note: "", ...markerFields(marker) });
      i += 1;
      continue;
    }
    const label = trimmed.match(imageLabel);
    if (!label) {
      i += 1;
      continue;
    }
    const number = trimmed.match(/Image\s+(\d+)/i)?.[1];
    const noteParts = [imageNote(label[1] ?? "")];
    let lastLine = i;
    let found: { line: number; match: RegExpMatchArray } | null = null;
    i += 1;
    while (i < lines.length) {
      const next = (lines[i] ?? "").trim();
      if (!next) {
        let ahead = i;
        while (ahead < lines.length && !(lines[ahead] ?? "").trim()) ahead += 1;
        if (mediaMarker.test((lines[ahead] ?? "").trim())) {
          i = ahead;
          continue;
        }
        break;
      }
      const nextMarker = next.match(mediaMarker);
      if (nextMarker) {
        found = { line: i, match: nextMarker };
        i += 1;
        break;
      }
      if (imageLabel.test(next)) break;
      noteParts.push(next.replace(/^\[(.*)\]$/, "$1").trim());
      lastLine = i;
      i += 1;
    }
    const note = noteParts.filter(Boolean).join(" ");
    const base = { label: number ? `Image ${number}` : `Image ${slots.length + 1}`, note };
    slots.push(found
      ? { ...base, markerLine: found.line, insertAt: found.line, ...markerFields(found.match) }
      : { ...base, markerLine: -1, insertAt: lastLine + 1, mediaId: 0, alt: "", caption: "", credit: "" });
  }
  return slots;
}

// Not trimmed: the editor rewrites the marker on every keystroke, so spaces must survive.
function cleanMarkerValue(value: string) {
  return value.replace(/[|\]\r\n]/g, " ");
}

export function formatMediaMarker(fields: { mediaId: number; alt: string; caption: string; credit: string }) {
  const id = fields.mediaId > 0 ? String(fields.mediaId) : "ID";
  return `[[media:${id}|${cleanMarkerValue(fields.alt)}|${cleanMarkerValue(fields.caption)}|${cleanMarkerValue(fields.credit)}]]`;
}

export function updateBodyImageSlot(
  raw: string,
  slot: BodyImageSlot,
  patch: Partial<Pick<BodyImageSlot, "mediaId" | "alt" | "caption" | "credit">>,
) {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const marker = formatMediaMarker({
    mediaId: patch.mediaId ?? slot.mediaId,
    alt: patch.alt ?? slot.alt,
    caption: patch.caption ?? slot.caption,
    credit: patch.credit ?? slot.credit,
  });
  if (slot.markerLine >= 0) lines[slot.markerLine] = marker;
  else lines.splice(slot.insertAt, 0, marker);
  return lines.join("\n");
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
