-- One atomic statement, including for the non-transactional down runner.
-- Only an unused expansion can be reversed without losing operator data.
DO $$
BEGIN
  LOCK TABLE institutions IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM institutions) THEN
    RAISE EXCEPTION 'School profile present. Keep migration 0017 and roll back the application only.';
  END IF;
  DROP INDEX institutions_single_school;
  ALTER TABLE institutions DROP COLUMN first_director_id, DROP COLUMN timezone, DROP COLUMN currency;
END $$;
