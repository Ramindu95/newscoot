ALTER TABLE stories
  ADD COLUMN home_slot text NOT NULL DEFAULT 'auto'
  CHECK (home_slot IN ('auto', 'lead', 'side', 'today', 'latest', 'most_read'));
