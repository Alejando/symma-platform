-- A patient email is unique per specialist instead of across the platform, so a specialist can no
-- longer learn that another specialist treats someone. Emails are already stored trimmed and
-- lowercased (20261123130000_unique_patient_email). Duplicates within one specialist cannot exist
-- under the previous global index; the check guards databases where it was never applied.
DO $$
DECLARE
  duplicated_emails TEXT;
BEGIN
  SELECT string_agg(therapist_id || ': ' || email || ' (' || patient_count || ' patients)', ', ')
  INTO duplicated_emails
  FROM (
    SELECT "therapist_id" AS therapist_id, "email" AS email, COUNT(*) AS patient_count
    FROM "patients"
    WHERE "email" IS NOT NULL
    GROUP BY "therapist_id", "email"
    HAVING COUNT(*) > 1
  ) AS duplicates;

  IF duplicated_emails IS NOT NULL THEN
    RAISE EXCEPTION 'Patient emails are duplicated within a therapist; resolve them before migrating: %', duplicated_emails;
  END IF;
END $$;

-- DropIndex
DROP INDEX "patients_email_key";

-- CreateIndex
CREATE UNIQUE INDEX "patients_therapist_id_email_key" ON "patients"("therapist_id", "email");
