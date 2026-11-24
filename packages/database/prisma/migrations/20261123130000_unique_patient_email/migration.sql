-- Emails become unique ignoring case and surrounding spaces. Duplicates must be resolved by hand
-- first: this migration refuses to run rather than pick which patient keeps the address.
DO $$
DECLARE
  duplicated_emails TEXT;
BEGIN
  SELECT string_agg(normalized_email || ' (' || patient_count || ' patients)', ', ')
  INTO duplicated_emails
  FROM (
    SELECT LOWER(BTRIM("email")) AS normalized_email, COUNT(*) AS patient_count
    FROM "patients"
    WHERE "email" IS NOT NULL AND BTRIM("email") <> ''
    GROUP BY LOWER(BTRIM("email"))
    HAVING COUNT(*) > 1
  ) AS duplicates;

  IF duplicated_emails IS NOT NULL THEN
    RAISE EXCEPTION 'Patient emails are duplicated ignoring case; resolve them before migrating: %', duplicated_emails;
  END IF;
END $$;

UPDATE "patients"
SET "email" = NULLIF(LOWER(BTRIM("email")), '')
WHERE "email" IS NOT NULL
  AND "email" IS DISTINCT FROM NULLIF(LOWER(BTRIM("email")), '');

-- CreateIndex
CREATE UNIQUE INDEX "patients_email_key" ON "patients"("email");
