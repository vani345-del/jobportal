-- Fix Subscription Timing Bug - Data Migration Script
-- This script corrects subscription start_date timestamps for existing users
-- where the start_date was incorrectly set using JavaScript timezone conversion
-- instead of database CURRENT_TIMESTAMP, causing cover letter limit checks to fail.

-- PROBLEM: Subscriptions created with JavaScript new Date() have timezone-converted
-- start_date values that are later than cover letters created with database CURRENT_TIMESTAMP.
-- This causes the query "WHERE created_on >= start_date" to return 0 rows incorrectly.

-- SOLUTION: Update subscription start_date to match the earliest cover letter created_on
-- timestamp for affected users, ensuring subscription limits work correctly.

-- Step 1: Identify affected users
-- These are users where subscription start_date is AFTER their earliest cover letter created_on
-- (which should be impossible in correct operation)
DO $$
DECLARE
    affected_count INTEGER;
BEGIN
    SELECT COUNT(DISTINCT us.user_id)
    INTO affected_count
    FROM cp.user_subscriptions us
    INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
    WHERE us.start_date > cl."createdOn"
    AND us.status = 'active';
    
    RAISE NOTICE 'Found % affected users with subscription timing issues', affected_count;
END $$;

-- Step 2: Display affected users for audit trail
SELECT 
    us.id AS subscription_id,
    us.user_id,
    us.subscription_id AS plan_id,
    s.name AS plan_name,
    us.start_date AS current_start_date,
    MIN(cl."createdOn") AS earliest_cover_letter,
    us.start_date - MIN(cl."createdOn") AS time_difference,
    COUNT(cl.id) AS cover_letter_count
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
WHERE us.start_date > cl."createdOn"
AND us.status = 'active'
GROUP BY us.id, us.user_id, us.subscription_id, s.name, us.start_date
ORDER BY us.user_id, us.start_date;

-- Step 3: Create backup of affected records before update
CREATE TABLE IF NOT EXISTS cp.user_subscriptions_timing_fix_backup AS
SELECT 
    us.*,
    NOW() AS backup_timestamp
FROM cp.user_subscriptions us
WHERE EXISTS (
    SELECT 1 
    FROM cp.cover_letters cl 
    WHERE cl."userId" = us.user_id 
    AND us.start_date > cl."createdOn"
)
AND us.status = 'active';

-- Step 4: Update subscription start_date to earliest cover letter created_on
-- This ensures subscription limits will correctly count all cover letters
WITH earliest_cover_letters AS (
    SELECT 
        cl."userId" AS user_id,
        MIN(cl."createdOn") AS earliest_created_on
    FROM cp.cover_letters cl
    GROUP BY cl."userId"
)
UPDATE cp.user_subscriptions us
SET start_date = ecl.earliest_created_on
FROM earliest_cover_letters ecl
WHERE us.user_id = ecl.user_id
AND us.start_date > ecl.earliest_created_on
AND us.status = 'active';

-- Step 5: Validation - Verify no users have start_date after their earliest cover letter
DO $$
DECLARE
    remaining_issues INTEGER;
BEGIN
    SELECT COUNT(DISTINCT us.user_id)
    INTO remaining_issues
    FROM cp.user_subscriptions us
    INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
    WHERE us.start_date > cl."createdOn"
    AND us.status = 'active';
    
    IF remaining_issues > 0 THEN
        RAISE WARNING 'Migration incomplete: % users still have timing issues', remaining_issues;
    ELSE
        RAISE NOTICE 'Migration successful: All subscription timing issues resolved';
    END IF;
END $$;

-- Step 6: Display corrected records for verification
SELECT 
    us.id AS subscription_id,
    us.user_id,
    us.subscription_id AS plan_id,
    s.name AS plan_name,
    us.start_date AS corrected_start_date,
    MIN(cl."createdOn") AS earliest_cover_letter,
    COUNT(cl.id) AS cover_letter_count,
    CASE 
        WHEN us.start_date <= MIN(cl."createdOn") THEN 'FIXED'
        ELSE 'STILL BROKEN'
    END AS status
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
WHERE us.id IN (
    SELECT id FROM cp.user_subscriptions_timing_fix_backup
)
GROUP BY us.id, us.user_id, us.subscription_id, s.name, us.start_date
ORDER BY us.user_id, us.start_date;

-- Step 7: Summary statistics
DO $$
DECLARE
    total_updated INTEGER;
    backup_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO backup_count FROM cp.user_subscriptions_timing_fix_backup;
    
    RAISE NOTICE '=== Migration Summary ===';
    RAISE NOTICE 'Total subscriptions backed up: %', backup_count;
    RAISE NOTICE 'Backup table: cp.user_subscriptions_timing_fix_backup';
    RAISE NOTICE 'To rollback: UPDATE cp.user_subscriptions us SET start_date = b.start_date FROM cp.user_subscriptions_timing_fix_backup b WHERE us.id = b.id';
END $$;

-- NOTES:
-- 1. This script is idempotent - it can be run multiple times safely
-- 2. Backup table is created before any updates for rollback capability
-- 3. Only affects ACTIVE subscriptions to avoid modifying historical data
-- 4. Validation step confirms all issues are resolved
-- 5. To rollback: Use the backup table to restore original start_date values
