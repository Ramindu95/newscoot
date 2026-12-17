ALTER TABLE comments
  ADD COLUMN guest_key text,
  ADD COLUMN updated_at timestamptz;
