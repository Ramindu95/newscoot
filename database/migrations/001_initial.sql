CREATE TABLE sections (
  slug text PRIMARY KEY,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX sections_name_lower_unique ON sections (lower(name));

CREATE TABLE authors (
  slug text PRIMARY KEY,
  name text NOT NULL,
  bio text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE media_assets (
  id bigserial PRIMARY KEY,
  filename text NOT NULL,
  mime_type text NOT NULL,
  content bytea NOT NULL,
  alt_text text NOT NULL DEFAULT '',
  credit text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (octet_length(content) <= 10485760)
);

CREATE TABLE stories (
  slug text PRIMARY KEY,
  section_slug text REFERENCES sections(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  author_slug text REFERENCES authors(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  title text NOT NULL,
  dek text NOT NULL DEFAULT '',
  body jsonb NOT NULL DEFAULT '[]'::jsonb,
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  read_time text NOT NULL DEFAULT '1 min read',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published')),
  developing boolean NOT NULL DEFAULT false,
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  views bigint NOT NULL DEFAULT 0 CHECK (views >= 0),
  image_id bigint REFERENCES media_assets(id) ON DELETE SET NULL,
  image_caption text,
  ai_assisted boolean NOT NULL DEFAULT false,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (jsonb_typeof(body) = 'array'),
  CHECK (jsonb_typeof(sources) = 'array')
);

CREATE INDEX stories_published_order_idx ON stories (published_at DESC) WHERE status = 'published';
CREATE INDEX stories_section_order_idx ON stories (section_slug, published_at DESC) WHERE status = 'published';
CREATE INDEX stories_views_idx ON stories (views DESC) WHERE status = 'published';
CREATE INDEX stories_tags_gin_idx ON stories USING gin (tags);

CREATE TABLE admin_users (
  id bigserial PRIMARY KEY,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_sessions_expiry_idx ON admin_sessions (expires_at);

CREATE TABLE admin_audit_log (
  id bigserial PRIMARY KEY,
  user_id bigint REFERENCES admin_users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE newsletter_subscribers (
  email text PRIMARY KEY,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'subscribed', 'unsubscribed')),
  confirmation_token_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

INSERT INTO sections (slug, name, sort_order) VALUES
  ('news', 'News', 10),
  ('sport', 'Sport', 20),
  ('business', 'Business', 30),
  ('crypto', 'Crypto', 40),
  ('blog', 'Blog', 50)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO authors (slug, name, bio) VALUES
  ('editorial-desk', 'Editorial Desk', 'The dailykeeper editorial desk.')
ON CONFLICT (slug) DO NOTHING;
