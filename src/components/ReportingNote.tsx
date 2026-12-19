import Link from "next/link";
import { formatDate } from "@/lib/data";
import { SITE } from "@/lib/site";

type Props = { sourceCount: number; aiAssisted: boolean; publishedAt: string; updatedAt?: string; authorName: string };

export default function ReportingNote({ sourceCount, aiAssisted, publishedAt, updatedAt, authorName }: Props) {
  const updated = updatedAt && updatedAt.slice(0, 10) !== publishedAt.slice(0, 10) ? updatedAt : null;
  return (
    <section className="reporting-note" aria-labelledby="reporting-note-title">
      <h2 id="reporting-note-title">How we reported this</h2>
      <ul>
        <li>
          {sourceCount > 0
            ? <>Written by {authorName} using {sourceCount} cited {sourceCount === 1 ? "source" : "sources"}, listed above.</>
            : <>Written by {authorName} from publicly available information and official statements.</>}
        </li>
        <li>Facts, names, figures and quotes were checked against the original sources before publication.</li>
        {aiAssisted && <li>AI tools assisted with drafting. A person reviewed, fact-checked and edited the article before it was published.</li>}
        <li>
          First published {formatDate(publishedAt)}{updated ? `, last updated ${formatDate(updated)}` : ""}. We update stories when new verified information becomes available.
        </li>
        <li>
          Spotted an error? Email <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a> or use our <Link href="/contact">contact page</Link>. Read our <Link href="/editorial-policy">editorial policy</Link>.
        </li>
      </ul>
    </section>
  );
}
