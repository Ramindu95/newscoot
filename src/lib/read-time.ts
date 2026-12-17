type ReadableBlock = { type: string; text?: string; items?: string[] };

export function readTimeFromBlocks(body: ReadableBlock[]): string {
  const words = body
    .flatMap((block) => (block.type === "list" ? block.items ?? [] : [block.text ?? ""]))
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return `${minutes} min read`;
}
