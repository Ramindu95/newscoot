import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import { AUTHORS, SAMPLE_STORIES } from "../src/lib/data";

loadEnvConfig(process.cwd());

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");

async function seed() {
  const pool = new Pool({ connectionString, application_name: "dailykeeper-seed" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const author of AUTHORS) {
      await client.query(
        `INSERT INTO authors (slug, name, bio) VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO NOTHING`,
        [author.slug, author.name, author.bio],
      );
    }

    for (const story of SAMPLE_STORIES) {
      await client.query(
        `INSERT INTO stories (
           slug, section_slug, author_slug, title, dek, body, published_at, updated_at,
           read_time, status, developing, tags, views, image_caption, ai_assisted, sources,
           seo_description, live_updates
         ) VALUES (
           $1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, 'published', $10, $11, $12,
           $13, $14, $15::jsonb, $16, $17::jsonb
         ) ON CONFLICT (slug) DO NOTHING`,
        [
          story.slug,
          story.category,
          story.authorSlug,
          story.title,
          story.dek,
          JSON.stringify(story.body),
          story.publishedAt,
          story.updatedAt ?? story.publishedAt,
          story.readTime,
          story.developing ?? false,
          story.tags,
          story.views,
          story.imageCaption ?? null,
          story.aiAssisted ?? false,
          JSON.stringify(story.sources ?? []),
          story.dek,
          JSON.stringify(story.liveUpdates ?? []),
        ],
      );
    }
    await client.query("COMMIT");
    console.info(`Seeded ${SAMPLE_STORIES.length} sample stories.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  console.error("Database seed failed.", error);
  process.exitCode = 1;
});
