ALTER TABLE media_assets ADD COLUMN object_key text;
ALTER TABLE media_assets ALTER COLUMN content DROP NOT NULL;
ALTER TABLE media_assets ADD CONSTRAINT media_assets_has_file CHECK (content IS NOT NULL OR object_key IS NOT NULL);
CREATE UNIQUE INDEX media_assets_object_key_unique ON media_assets (object_key) WHERE object_key IS NOT NULL;
