-- Routines archived before their start date got that day as end date; they end on their start
-- date instead, so no routine ends before it starts.
UPDATE "routines"
SET "end_date" = "start_date"
WHERE "status" = 'ARCHIVED'
  AND "end_date" < "start_date";
