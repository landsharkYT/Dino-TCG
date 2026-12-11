\set ON_ERROR_STOP on

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET LOCAL synchronous_commit = on;
LOCK TABLE species_families IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  squid_count integer;
  cephalopod_count integer;
BEGIN
  SELECT count(*) INTO squid_count FROM species_families WHERE lower(name) = 'squid';
  SELECT count(*) INTO cephalopod_count FROM species_families WHERE lower(name) = 'cephalopods';
  IF squid_count > 1 OR cephalopod_count > 1 OR (squid_count > 0 AND cephalopod_count > 0) THEN
    RAISE EXCEPTION 'Conflicting Squid/Cephalopods catalog rows. No changes applied. Resolve the catalog conflict before rerunning; this command never merges or deletes rows.';
  END IF;
  IF squid_count = 1 THEN
    UPDATE species_families SET name = 'Cephalopods', updated_at = now() WHERE lower(name) = 'squid';
  END IF;
END $$;

INSERT INTO species_families (name)
VALUES ('Birds'), ('Arthropods'), ('Cephalopods')
ON CONFLICT (name) DO NOTHING;

SELECT id, name FROM species_families
WHERE name IN ('Birds', 'Arthropods', 'Cephalopods') ORDER BY name;
COMMIT;
