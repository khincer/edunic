-- Drizzle applies the migration in one transaction. Exclude profile writers
-- from the ambiguity check through installation of the unique index.
LOCK TABLE institutions IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
BEGIN
  IF (SELECT count(*) FROM institutions) > 1 THEN
    RAISE EXCEPTION 'Multiple school profiles exist. Resolve installation ownership offline.';
  END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX institutions_single_school ON institutions ((true));
--> statement-breakpoint
ALTER TABLE institutions
  ADD COLUMN timezone text,
  ADD COLUMN currency text,
  ADD COLUMN first_director_id uuid REFERENCES users(id),
  ADD CONSTRAINT institutions_provisioned_profile_check CHECK (
    first_director_id IS NULL OR
    (timezone IS NOT NULL AND length(trim(timezone)) > 0 AND
     currency IS NOT NULL AND currency ~ '^[A-Z]{3}$')
  );
