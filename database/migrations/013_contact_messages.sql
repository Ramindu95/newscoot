CREATE TABLE IF NOT EXISTS contact_messages (
  id bigserial PRIMARY KEY,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  emailed boolean NOT NULL DEFAULT false,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_messages_created_idx ON contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS contact_messages_email_idx ON contact_messages (email, created_at DESC);
