-- Add new columns for enhanced referral request tracking
-- This migration adds commission tracking, rejection reasons, and referral attempt tracking

-- Add commission percentage column
ALTER TABLE cp.referrals_requests 
ADD COLUMN IF NOT EXISTS commission_percentage NUMERIC(5,2);

-- Add commission amount column
ALTER TABLE cp.referrals_requests 
ADD COLUMN IF NOT EXISTS commission_amount NUMERIC(12,2);

-- Add rejection reason column
ALTER TABLE cp.referrals_requests 
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Add referral attempt number column (tracks how many times this candidate has been referred)
ALTER TABLE cp.referrals_requests 
ADD COLUMN IF NOT EXISTS referral_attempt_number SMALLINT DEFAULT 1;

-- Add comment for documentation
COMMENT ON COLUMN cp.referrals_requests.commission_percentage IS 'Commission percentage for placed candidates';
COMMENT ON COLUMN cp.referrals_requests.commission_amount IS 'Calculated commission amount in dollars';
COMMENT ON COLUMN cp.referrals_requests.rejection_reason IS 'Reason for rejection if status is rejected';
COMMENT ON COLUMN cp.referrals_requests.referral_attempt_number IS 'Number of times this candidate has been referred (increments on retry)';

-- Update existing records to have attempt number 1
UPDATE cp.referrals_requests 
SET referral_attempt_number = 1 
WHERE referral_attempt_number IS NULL;
