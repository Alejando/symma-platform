-- Archived routines always have an end date. Existing ones take the calendar day of their last
-- update in the default application time zone (America/Mexico_City), stored at UTC midnight like
-- every other date-only column.
UPDATE "routines"
SET "end_date" = DATE_TRUNC('day', ("updated_at" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Mexico_City')
WHERE "status" = 'ARCHIVED'
  AND "end_date" IS NULL;
