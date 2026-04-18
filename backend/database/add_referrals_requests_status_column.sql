-- Adds lifecycle status support for cp.referrals_requests admin workflow.
-- Canonical statuses: pending, eligible, shortlisted, rejected

ALTER TABLE cp.referrals_requests
ADD COLUMN IF NOT EXISTS status varchar(32);

UPDATE cp.referrals_requests
SET status = CASE
  WHEN COALESCE(is_placed, false) = true THEN 'shortlisted'
  ELSE 'pending'
END
WHERE status IS NULL OR btrim(status) = '';

ALTER TABLE cp.referrals_requests
ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE cp.referrals_requests
ALTER COLUMN status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referrals_requests_status_check'
      AND connamespace = 'cp'::regnamespace
  ) THEN
    ALTER TABLE cp.referrals_requests
    ADD CONSTRAINT referrals_requests_status_check
    CHECK (status IN ('pending', 'eligible', 'shortlisted', 'rejected'));
  END IF;
END $$;
