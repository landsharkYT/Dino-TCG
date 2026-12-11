-- Apply only through the reviewed, restore-tested account deployment operation.
-- Run this file in one transaction. Repeating it is safe after a completed migration.
CREATE TABLE IF NOT EXISTS account_schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE users ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS image text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_username text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_designer boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_owner boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM users WHERE username !~ '^[a-zA-Z0-9_]{3,30}$') THEN
  RAISE EXCEPTION 'legacy_username_requires_review';
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users(lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users(lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM account_schema_migrations WHERE version=1) THEN
    UPDATE users SET name=username, display_username=username, username=lower(username), is_designer=true;
    ALTER TABLE users DROP COLUMN IF EXISTS password_hash;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS auth_sessions (
 id uuid PRIMARY KEY, token text NOT NULL UNIQUE, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), ip_address text, user_agent text
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id);
CREATE TABLE IF NOT EXISTS auth_accounts (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, account_id text NOT NULL, provider_id text NOT NULL,
 password text, access_token text, refresh_token text, id_token text, scope text, access_token_expires_at timestamptz, refresh_token_expires_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(provider_id,account_id)
);
CREATE INDEX IF NOT EXISTS auth_accounts_user_idx ON auth_accounts(user_id);
CREATE TABLE IF NOT EXISTS auth_verifications (id uuid PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS auth_verifications_identifier_idx ON auth_verifications(identifier);
CREATE TABLE IF NOT EXISTS auth_two_factors (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, secret text NOT NULL, backup_codes text NOT NULL, verified boolean NOT NULL DEFAULT true, failed_verification_count integer NOT NULL DEFAULT 0, locked_until timestamptz);
CREATE INDEX IF NOT EXISTS auth_two_factors_user_idx ON auth_two_factors(user_id);
CREATE TABLE IF NOT EXISTS auth_rate_limits (id uuid PRIMARY KEY, key text NOT NULL UNIQUE, count integer NOT NULL, last_request bigint NOT NULL);
CREATE TABLE IF NOT EXISTS account_decks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 40), entries jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
 source_id text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS account_decks_user_idx ON account_decks(user_id);
CREATE TABLE IF NOT EXISTS account_deletion_events (user_id uuid PRIMARY KEY, deleted_at timestamptz NOT NULL DEFAULT now());
CREATE OR REPLACE FUNCTION protect_last_account_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.is_owner AND NOT OLD.suspended AND (TG_OP='DELETE' OR NOT NEW.is_owner OR NEW.suspended) THEN
  PERFORM pg_advisory_xact_lock(1635082071);
  IF NOT EXISTS(SELECT 1 FROM users WHERE is_owner AND NOT suspended AND id<>OLD.id) THEN
   RAISE EXCEPTION 'last_owner' USING ERRCODE='23514';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS protect_account_owner ON users;
CREATE TRIGGER protect_account_owner BEFORE DELETE OR UPDATE ON users FOR EACH ROW EXECUTE FUNCTION protect_last_account_owner();
CREATE OR REPLACE FUNCTION record_account_deletion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO account_deletion_events(user_id) VALUES(OLD.id) ON CONFLICT(user_id) DO NOTHING;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS record_account_deletion ON users;
CREATE TRIGGER record_account_deletion AFTER DELETE ON users FOR EACH ROW EXECUTE FUNCTION record_account_deletion();
INSERT INTO account_schema_migrations(version) VALUES(1) ON CONFLICT DO NOTHING;
