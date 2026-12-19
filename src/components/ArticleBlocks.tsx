import StoryImage from "./StoryImage";
import InlineText from "./InlineText";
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

/** Client-safe body renderer — no ads or server-only imports. */
export default function ArticleBlocks({
  body,
  mediaBase = "/api/media",
  showPlaceholders = false,
}: {
  body: Block[];
  mediaBase?: string;
  showPlaceholders?: boolean;
}) {
  return (
    <div className="prose">
      {body.map((b, i) => (
        <div key={i} className="blk">
          {showPlaceholders && b.type === "image" && b.mediaId <= 0 && (
            <figure className="inline-art inline-art-empty">
              <div className="art">{b.alt || "Image spot"} · add it under Article images</div>
            </figure>
          )}
          {b.type === "h2" && <h2 id={slugify(b.text)}>{b.text}</h2>}
          {b.type === "p" && <p><InlineText text={b.text} /></p>}
          {b.type === "quote" && (
            <blockquote>
              <p><InlineText text={b.text} /></p>
              {b.cite && <cite>{b.cite}</cite>}
            </blockquote>
          )}
          {b.type === "list" && (b.ordered ? (
            <ol>
              {b.items.map((it) => (
                <li key={it}><InlineText text={it} /></li>
              ))}
            </ol>
          ) : (
            <ul>
              {b.items.map((it) => (
                <li key={it}><InlineText text={it} /></li>
              ))}
            </ul>
          ))}
          {b.type === "image" && b.mediaId > 0 && (
            <figure className="inline-art">
              <div className="art has-image">
                <StoryImage
                  src={`${mediaBase}/${b.mediaId}`}
                  alt={b.alt || b.caption || "Article image"}
                  sizes="(max-width: 860px) 100vw, 720px"
                />
              </div>
              {(b.caption || b.credit) && (
                <figcaption>
                  {b.caption}
                  {b.caption && b.credit ? " · " : ""}
                  {b.credit ? `Photo: ${b.credit}` : ""}
                </figcaption>
              )}
            </figure>
          )}
          {b.type === "table" && (
            <figure className="article-table">
              {b.caption && <figcaption>{b.caption}</figcaption>}
              <div className="table-scroll" role="region" aria-label={b.caption || "Comparison table"} tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      {b.headers.map((header) => (
                        <th key={header} scope="col"><InlineText text={header} /></th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, rowIndex) => (
                      <tr key={`${row[0]}-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td key={`${rowIndex}-${cellIndex}`}><InlineText text={cell} /></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </figure>
          )}
          {b.type === "faq" && (
            <section className="article-faq" aria-label="Frequently asked questions">
              {b.items.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary><InlineText text={item.question} /></summary>
                  <p><InlineText text={item.answer} /></p>
                </details>
              ))}
            </section>
          )}
        </div>
      ))}
    </div>
  );
}
