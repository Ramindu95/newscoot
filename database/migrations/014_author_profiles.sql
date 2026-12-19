ALTER TABLE authors ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT '';
ALTER TABLE authors ADD COLUMN IF NOT EXISTS expertise text NOT NULL DEFAULT '';

UPDATE authors
SET bio = '', updated_at = now()
WHERE bio = name || ' writes for newscoot.' OR bio = 'The dailykeeper editorial desk.';
