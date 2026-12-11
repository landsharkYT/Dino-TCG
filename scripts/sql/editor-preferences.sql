BEGIN;
CREATE TABLE IF NOT EXISTS user_color_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  colors text[] NOT NULL DEFAULT '{}',
  CONSTRAINT recent_colors_limit CHECK (cardinality(colors) <= 6)
);
CREATE TABLE IF NOT EXISTS editor_art_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  urls text[] NOT NULL DEFAULT '{}',
  expires_at timestamptz NOT NULL
);
COMMIT;
