-- Content tables match docs/CONTENT-MODEL.md section 5.
-- writer_users and subscriber_credentials are login tables. They are not part of the content model.

CREATE TABLE IF NOT EXISTS authors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  bio text NOT NULL DEFAULT '',
  photo text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  blurb text NOT NULL DEFAULT '',
  cadence text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  dek text NOT NULL,
  series_id uuid NOT NULL REFERENCES series (id),
  author_id uuid NOT NULL REFERENCES authors (id),
  access text NOT NULL CHECK (access IN ('free', 'paid')),
  status text NOT NULL CHECK (status IN ('draft', 'scheduled', 'published')),
  published_at timestamptz,
  hero_image text,
  hero_alt text,
  featured boolean NOT NULL DEFAULT false,
  seo_description text,
  body_md text NOT NULL,
  preview_md text NOT NULL,
  paid_md text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('scheduled', 'published') OR published_at IS NOT NULL),
  CHECK (hero_image IS NULL OR (hero_alt IS NOT NULL AND length(trim(hero_alt)) > 0))
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id uuid NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags (id),
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE IF NOT EXISTS charts (
  id text PRIMARY KEY,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  type text NOT NULL,
  x_label text NOT NULL DEFAULT '',
  y_label text NOT NULL DEFAULT '',
  is_sample boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT '',
  data jsonb NOT NULL,
  CHECK (is_sample OR length(trim(source)) > 0)
);

CREATE TABLE IF NOT EXISTS subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  confirmed_at timestamptz,
  source text NOT NULL DEFAULT '',
  CHECK (email = lower(email))
);

CREATE TABLE IF NOT EXISTS subscriber_credentials (
  subscriber_id uuid PRIMARY KEY REFERENCES subscribers (id) ON DELETE CASCADE,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id uuid NOT NULL REFERENCES subscribers (id) ON DELETE CASCADE,
  plan text NOT NULL,
  status text NOT NULL,
  trial_ends_at timestamptz
);

CREATE TABLE IF NOT EXISTS writer_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  CHECK (email = lower(email))
);

CREATE INDEX IF NOT EXISTS posts_status_published_idx ON posts (status, published_at DESC);
CREATE INDEX IF NOT EXISTS subscriptions_subscriber_idx ON subscriptions (subscriber_id);
