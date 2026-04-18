-- Prevent overflow for realistic salary values in referral requests.
-- Existing columns were numeric(5,2), which only allows up to 999.99.

ALTER TABLE cp.referrals_requests
  ALTER COLUMN current_salary TYPE numeric(12,2) USING current_salary::numeric(12,2),
  ALTER COLUMN expected_salary TYPE numeric(12,2) USING expected_salary::numeric(12,2),
  ALTER COLUMN placed_salary TYPE numeric(12,2) USING placed_salary::numeric(12,2);
