import AdSlot from "./AdSlot";
import StoryImage from "./StoryImage";
import InlineText from "./InlineText";
import { headings, Toc } from "./ArticleBlocks";
import { slugify, type Block } from "@/lib/data";

export { headings, Toc };

function midArticleAdIndexes(body: Block[]) {
  const headingIndexes = body.flatMap((block, index) => (block.type === "h2" ? [index] : []));
  if (headingIndexes.length < 4) return new Set<number>();
  const pick = headingIndexes[Math.floor(headingIndexes.length / 2)] ?? -1;
  return pick >= 0 ? new Set([pick]) : new Set<number>();
}

export default function ArticleBody({ body, adAfter, showAds = true }: { body: Block[]; adAfter?: number; showAds?: boolean }) {
  const midAds = showAds ? midArticleAdIndexes(body) : new Set<number>();
  return (
    <div className="prose">
      {body.map((b, i) => (
        <div key={i} className="blk">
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
                  src={`/api/media/${b.mediaId}`}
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
          {showAds && (adAfter === i || midAds.has(i)) && <AdSlot size="in-feed" />}
        </div>
      ))}
    </div>
  );
}
