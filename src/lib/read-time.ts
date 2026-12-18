type ReadableBlock = {
  type: string;
  text?: string;
  items?: string[] | { question: string; answer: string }[];
  headers?: string[];
  rows?: string[][];
  caption?: string;
  alt?: string;
  credit?: string;
};

function blockWords(block: ReadableBlock): string[] {
  if (block.type === "list") return (block.items as string[] | undefined) ?? [];
  if (block.type === "faq") {
    return ((block.items as { question: string; answer: string }[] | undefined) ?? []).flatMap((item) => [item.question, item.answer]);
  }
  if (block.type === "table") {
    return [
      block.caption ?? "",
      ...(block.headers ?? []),
      ...(block.rows ?? []).flat(),
    ];
  }
  if (block.type === "image") {
    return [block.alt ?? "", block.caption ?? "", block.credit ?? ""];
  }
  return [block.text ?? ""];
}

export function readTimeFromBlocks(body: ReadableBlock[]): string {
  const words = body
    .flatMap(blockWords)
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return `${minutes} min read`;
}
