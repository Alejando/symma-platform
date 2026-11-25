-- Specialist emails become case-insensitive. Emails that only differ in case or surrounding spaces
-- must be resolved by hand first: this migration refuses to run rather than pick which account
-- keeps the address.
DO $$
DECLARE
  duplicated_emails TEXT;
BEGIN
  SELECT string_agg(normalized_email || ' (' || therapist_count || ' therapists)', ', ')
  INTO duplicated_emails
  FROM (
    SELECT LOWER(BTRIM("email")) AS normalized_email, COUNT(*) AS therapist_count
    FROM "therapists"
    GROUP BY LOWER(BTRIM("email"))
    HAVING COUNT(*) > 1
  ) AS duplicates;

  IF duplicated_emails IS NOT NULL THEN
    RAISE EXCEPTION 'Therapist emails are duplicated ignoring case; resolve them before migrating: %', duplicated_emails;
  END IF;
END $$;

UPDATE "therapists"
SET "email" = LOWER(BTRIM("email"))
WHERE "email" <> LOWER(BTRIM("email"));

-- Every writer (API, seed, manual SQL) must store the normalized form, or that account could no
-- longer log in.
ALTER TABLE "therapists"
ADD CONSTRAINT "therapists_email_normalized_check" CHECK ("email" = LOWER(BTRIM("email")));
