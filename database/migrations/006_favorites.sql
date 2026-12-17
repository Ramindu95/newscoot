CREATE TABLE favorites (
  user_id bigint NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  story_slug text NOT NULL REFERENCES stories(slug) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, story_slug)
);

CREATE INDEX favorites_user_idx ON favorites (user_id, created_at DESC);
