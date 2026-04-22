-- Update the status check constraint to include 'placed' status
-- This fixes the error: "violates check constraint referrals_requests_status_check"

-- First, drop the old constraint
ALTER TABLE cp.referrals_requests 
DROP CONSTRAINT IF EXISTS referrals_requests_status_check;

-- Add the new constraint with 'placed' status included
ALTER TABLE cp.referrals_requests 
ADD CONSTRAINT referrals_requests_status_check 
CHECK (status IN ('pending', 'eligible', 'shortlisted', 'placed', 'rejected'));

-- Verify the constraint was updated
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conname = 'referrals_requests_status_check';

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Status constraint updated successfully!';
  RAISE NOTICE 'Allowed statuses: pending, eligible, shortlisted, placed, rejected';
END $$;
