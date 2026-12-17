ALTER TABLE stories
  ADD COLUMN IF NOT EXISTS live_updates jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'stories_live_updates_array') THEN
    ALTER TABLE stories
      ADD CONSTRAINT stories_live_updates_array CHECK (jsonb_typeof(live_updates) = 'array');
  END IF;
END $$;

ALTER TABLE stories
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

CREATE OR REPLACE FUNCTION stories_search_vector_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.dek, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.seo_description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(array_to_string(NEW.tags, ' '), '')), 'B') ||
    setweight(to_tsvector('english', coalesce(NEW.body::text, '')), 'C');
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS stories_search_vector_trigger ON stories;
CREATE TRIGGER stories_search_vector_trigger
  BEFORE INSERT OR UPDATE OF title, dek, seo_description, tags, body
  ON stories
  FOR EACH ROW EXECUTE FUNCTION stories_search_vector_update();

UPDATE stories SET title = title WHERE search_vector IS NULL;

CREATE INDEX IF NOT EXISTS stories_search_idx ON stories USING gin (search_vector);
CREATE INDEX IF NOT EXISTS stories_developing_idx ON stories (updated_at DESC) WHERE status = 'published' AND developing;

UPDATE stories
SET live_updates = jsonb_build_array(jsonb_build_object(
  'at', to_char(COALESCE(updated_at, published_at, now()) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'text', 'Services have been restored for most users. We are checking for further status updates.'
))
WHERE slug = 'meta-outage-what-it-means-for-businesses'
  AND developing = true
  AND live_updates = '[]'::jsonb;
