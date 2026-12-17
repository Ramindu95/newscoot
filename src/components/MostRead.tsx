import Link from "next/link";
import { getMostRead } from "@/lib/public-data";

export default async function MostRead() {
  const stories = await getMostRead(5);
  return (
    <section className="most-read" aria-labelledby="most-read-title">
      <h2 className="sec" id="most-read-title">Most read</h2>
      <ol>
        {stories.map((s, i) => (
          <li key={s.slug}>
            <span className="rank">{i + 1}</span>
            <Link href={`/article/${s.slug}`}>{s.title}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
