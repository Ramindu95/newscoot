ALTER TABLE admin_users
  ADD COLUMN avatar bytea,
  ADD COLUMN avatar_mime text;

ALTER TABLE admin_users
  ADD CONSTRAINT admin_users_avatar_size CHECK (avatar IS NULL OR octet_length(avatar) <= 2097152),
  ADD CONSTRAINT admin_users_avatar_pair CHECK ((avatar IS NULL) = (avatar_mime IS NULL)),
  ADD CONSTRAINT admin_users_avatar_mime CHECK (
    avatar_mime IS NULL OR avatar_mime IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif')
  );

CREATE TABLE comments (
  id bigserial PRIMARY KEY,
  story_slug text NOT NULL REFERENCES stories(slug) ON DELETE CASCADE,
  parent_id bigint REFERENCES comments(id) ON DELETE CASCADE,
  user_id bigint REFERENCES admin_users(id) ON DELETE SET NULL,
  author_name text NOT NULL CHECK (char_length(author_name) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX comments_story_idx ON comments (story_slug, created_at);
CREATE INDEX comments_parent_idx ON comments (parent_id);
