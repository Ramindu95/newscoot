import AdSlot from "./AdSlot";
import { slugify, type Block } from "@/lib/data";

export function headings(body: Block[]) {
  return body.filter((b): b is Extract<Block, { type: "h2" }> => b.type === "h2").map((b) => ({ id: slugify(b.text), text: b.text }));
}

export function Toc({ body }: { body: Block[] }) {
  const items = headings(body);
  if (items.length < 3) return null;
  return (
    <nav className="toc" aria-label="In this article">
      <strong>In this article</strong>
      <ol>
        {items.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`}>{h.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default function ArticleBody({ body, adAfter }: { body: Block[]; adAfter?: number }) {
  return (
    <div className="prose">
      {body.map((b, i) => (
        <div key={i} className="blk">
          {b.type === "h2" && <h2 id={slugify(b.text)}>{b.text}</h2>}
          {b.type === "p" && <p>{b.text}</p>}
          {b.type === "quote" && (
            <blockquote>
              <p>{b.text}</p>
              {b.cite && <cite>{b.cite}</cite>}
            </blockquote>
          )}
          {b.type === "list" && (
            <ul>
              {b.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          )}
          {adAfter === i && <AdSlot size="in-feed" />}
        </div>
      ))}
    </div>
  );
}
