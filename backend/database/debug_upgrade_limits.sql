-- ============================================================================
-- DEBUG SCRIPT: Check Upgrade Limits Issue
-- ============================================================================
-- This script helps debug why merged limits are not showing correctly
-- ============================================================================

-- STEP 1: Check PAYMENT_UPGRADE_TYPE configuration
-- ============================================================================
SELECT 
    id,
    key,
    value,
    description,
    created_on,
    updated_on
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Expected: value = 'config'
-- If not, run: UPDATE md.config_keys SET value = 'config' WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- ============================================================================
-- STEP 2: Check your current active subscription
-- ============================================================================
-- Replace YOUR_USER_ID with your actual user ID
SELECT 
    us.id,
    us.user_id,
    s.name as plan_name,
    us.status,
    us.start_date,
    us.end_date,
    us.is_addon,
    us.is_upgraded,
    us.upgraded_type,
    -- Max limits (from plan snapshot)
    us.max_resumes_download,
    us.max_cover_letters_download,
    us.max_ats_checks,
    us.max_job_match,
    us.max_jobs_apply,
    us.max_jobs_tailor,
    -- Remaining limits (current usage)
    us.remaining_resumes_download,
    us.remaining_cover_letters_download,
    us.remaining_ats_checks,
    us.remaining_job_match,
    us.remaining_jobs_apply,
    us.remaining_jobs_tailor,
    -- Payment info
    us.paid_amount,
    us.transaction_id
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID  -- REPLACE THIS
ORDER BY us.start_date DESC;

-- ============================================================================
-- STEP 3: Check if plan is expired or still active
-- ============================================================================
-- Replace YOUR_USER_ID with your actual user ID
SELECT 
    us.id,
    s.name as plan_name,
    us.end_date,
    NOW() as current_time,
    CASE 
        WHEN us.end_date < NOW() THEN 'EXPIRED'
        ELSE 'ACTIVE'
    END as plan_status,
    CASE 
        WHEN us.end_date < NOW() THEN 'Should give FRESH limits (no carry forward)'
        ELSE 'Should MERGE limits (old remaining + new max)'
    END as expected_behavior
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID  -- REPLACE THIS
  AND us.status = 'active'
ORDER BY us.start_date DESC;

-- ============================================================================
-- STEP 4: Calculate what the merged limits SHOULD be
-- ============================================================================
-- This shows what the limits should be if merging is working correctly
-- Replace YOUR_USER_ID with your actual user ID

WITH current_plan AS (
    SELECT 
        us.id,
        s.name as plan_name,
        us.remaining_resumes_download as old_remaining_resumes,
        us.remaining_cover_letters_download as old_remaining_cover_letters,
        us.remaining_ats_checks as old_remaining_ats,
        us.end_date,
        CASE WHEN us.end_date < NOW() THEN true ELSE false END as is_expired
    FROM cp.user_subscriptions us
    JOIN md.subscriptions s ON us.subscription_id = s.id
    WHERE us.user_id = YOUR_USER_ID  -- REPLACE THIS
      AND us.status = 'expired'
      AND us.is_upgraded = true
    ORDER BY us.start_date DESC
    LIMIT 1
),
new_plan AS (
    SELECT 
        us.id,
        s.name as plan_name,
        s.max_resumes_download as new_max_resumes,
        s.max_cover_letters_download as new_max_cover_letters,
        s.max_ats_checks as new_max_ats,
        us.remaining_resumes_download as actual_remaining_resumes,
        us.remaining_cover_letters_download as actual_remaining_cover_letters,
        us.remaining_ats_checks as actual_remaining_ats
    FROM cp.user_subscriptions us
    JOIN md.subscriptions s ON us.subscription_id = s.id
    WHERE us.user_id = YOUR_USER_ID  -- REPLACE THIS
      AND us.status = 'active'
    ORDER BY us.start_date DESC
    LIMIT 1
)
SELECT 
    cp.plan_name as old_plan,
    np.plan_name as new_plan,
    cp.is_expired,
    CASE 
        WHEN cp.is_expired THEN 'FRESH limits (no carry forward)'
        ELSE 'MERGED limits (old + new)'
    END as expected_behavior,
    -- Resumes
    cp.old_remaining_resumes,
    np.new_max_resumes,
    CASE 
        WHEN cp.is_expired THEN np.new_max_resumes
        ELSE cp.old_remaining_resumes + np.new_max_resumes
    END as expected_remaining_resumes,
    np.actual_remaining_resumes,
    CASE 
        WHEN cp.is_expired AND np.actual_remaining_resumes = np.new_max_resumes THEN '✅ CORRECT'
        WHEN NOT cp.is_expired AND np.actual_remaining_resumes = (cp.old_remaining_resumes + np.new_max_resumes) THEN '✅ CORRECT'
        ELSE '❌ WRONG'
    END as resumes_status,
    -- Cover Letters
    cp.old_remaining_cover_letters,
    np.new_max_cover_letters,
    CASE 
        WHEN cp.is_expired THEN np.new_max_cover_letters
        ELSE cp.old_remaining_cover_letters + np.new_max_cover_letters
    END as expected_remaining_cover_letters,
    np.actual_remaining_cover_letters,
    CASE 
        WHEN cp.is_expired AND np.actual_remaining_cover_letters = np.new_max_cover_letters THEN '✅ CORRECT'
        WHEN NOT cp.is_expired AND np.actual_remaining_cover_letters = (cp.old_remaining_cover_letters + np.new_max_cover_letters) THEN '✅ CORRECT'
        ELSE '❌ WRONG'
    END as cover_letters_status
FROM current_plan cp, new_plan np;

-- ============================================================================
-- STEP 5: Check backend logs
-- ============================================================================
-- After running an upgrade, check your backend logs for these messages:
--
-- 1. Config mode detection:
--    [Subscriptions] ✅ UPGRADE MODE: CONFIG
--
-- 2. Limit calculation:
--    [Subscriptions] CALCULATE MERGED LIMITS - DETAILED DEBUG
--    [Subscriptions] Current Plan: Basic
--    [Subscriptions] Is Expired: false
--    [Subscriptions] Current Remaining Resumes: 3
--    [Subscriptions] New Max Resumes: 10
--
-- 3. Merged limits:
--    [Subscriptions] Config mode: Merged limits assigned
--    [Subscriptions] DETAILED LIMIT BREAKDOWN:
--    [Subscriptions]   - Resumes: 13
--
-- If you don't see these logs, the code is not being executed correctly.
-- ============================================================================

-- ============================================================================
-- STEP 6: Manual fix if limits are wrong
-- ============================================================================
-- If the limits were not merged correctly, you can manually fix them:
-- (Only run this if you confirmed the limits are wrong)

-- First, check what they should be (from STEP 4 above)
-- Then update:

/*
UPDATE cp.user_subscriptions
SET 
    remaining_resumes_download = OLD_REMAINING + NEW_MAX,  -- Replace with actual values
    remaining_cover_letters_download = OLD_REMAINING + NEW_MAX,  -- Replace with actual values
    remaining_ats_checks = OLD_REMAINING + NEW_MAX,  -- Replace with actual values
    remaining_job_match = OLD_REMAINING + NEW_MAX,  -- Replace with actual values
    remaining_jobs_apply = OLD_REMAINING + NEW_MAX,  -- Replace with actual values
    remaining_jobs_tailor = OLD_REMAINING + NEW_MAX  -- Replace with actual values
WHERE user_id = YOUR_USER_ID
  AND status = 'active'
  AND is_addon = false;
*/

-- ============================================================================
-- EXAMPLE: If old plan had 3 resumes remaining and new plan has 10 max:
-- ============================================================================
/*
UPDATE cp.user_subscriptions
SET 
    remaining_resumes_download = 13,  -- 3 + 10
    remaining_cover_letters_download = 15,  -- 5 + 10 (example)
    remaining_ats_checks = 8,  -- 3 + 5 (example)
    remaining_job_match = 20,  -- 10 + 10 (example)
    remaining_jobs_apply = 12,  -- 2 + 10 (example)
    remaining_jobs_tailor = 13  -- 3 + 10 (example)
WHERE user_id = YOUR_USER_ID
  AND status = 'active'
  AND is_addon = false;
*/
