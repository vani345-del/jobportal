-- =====================================================
-- ATS RUNS TIMEZONE FIX FOR PRODUCTION
-- =====================================================
-- This script documents the timezone fix for ATS run counting
-- The actual fix is in the application code (subscriptions.service.ts)
-- which now uses explicit UTC timezone handling for ATS run queries
--
-- Issue: ATS runs were being counted incorrectly due to timezone mismatches
-- between subscription start_date and ats_runs.created_on timestamps
--
-- Solution: Use raw SQL with "AT TIME ZONE 'UTC'" for consistent comparison
-- =====================================================

-- VERIFICATION QUERIES
-- Run these to verify the fix is working correctly

-- 1. Check subscription timing for a specific user
SELECT 
    us.id as subscription_id,
    us.user_id,
    us.start_date,
    us.start_date AT TIME ZONE 'UTC' as start_date_utc,
    us.end_date,
    s.name as plan_name,
    sc.max_ats_runs_per_month
FROM cp.user_subscriptions us
JOIN cp.subscriptions s ON us.subscription_id = s.id
JOIN cp.subscription_configuration sc ON s.id = sc.subscription_id
WHERE us.user_id = :user_id  -- Replace with actual user_id
AND us.status = 'active'
ORDER BY us.start_date DESC
LIMIT 1;

-- 2. Check ATS runs for a specific user with timezone comparison
SELECT 
    ar.id,
    ar.user_id,
    ar.created_on,
    ar.created_on AT TIME ZONE 'UTC' as created_on_utc,
    ar.resume_id,
    ar.score
FROM cp.ats_runs ar
WHERE ar.user_id = :user_id  -- Replace with actual user_id
ORDER BY ar.created_on DESC;

-- 3. Compare ATS runs against subscription start date (UTC)
WITH user_subscription AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc,
        sc.max_ats_runs_per_month
    FROM cp.user_subscriptions us
    JOIN cp.subscription_configuration sc ON us.subscription_id = sc.subscription_id
    WHERE us.user_id = :user_id  -- Replace with actual user_id
    AND us.status = 'active'
    ORDER BY us.start_date DESC
    LIMIT 1
)
SELECT 
    ar.id,
    ar.created_on AT TIME ZONE 'UTC' as created_on_utc,
    us.start_date_utc,
    CASE 
        WHEN ar.created_on AT TIME ZONE 'UTC' >= us.start_date_utc THEN 'COUNTED'
        ELSE 'NOT COUNTED (before subscription)'
    END as status,
    us.max_ats_runs_per_month
FROM cp.ats_runs ar
CROSS JOIN user_subscription us
WHERE ar.user_id = :user_id  -- Replace with actual user_id
ORDER BY ar.created_on DESC;

-- 4. Count ATS runs per user in current subscription period (UTC-aware)
WITH user_subscriptions AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc,
        sc.max_ats_runs_per_month,
        s.name as plan_name
    FROM cp.user_subscriptions us
    JOIN cp.subscriptions s ON us.subscription_id = s.id
    JOIN cp.subscription_configuration sc ON s.id = sc.subscription_id
    WHERE us.status = 'active'
)
SELECT 
    us.user_id,
    us.plan_name,
    us.start_date_utc,
    COUNT(ar.id) as ats_runs_count,
    us.max_ats_runs_per_month,
    CASE 
        WHEN COUNT(ar.id) >= us.max_ats_runs_per_month THEN 'LIMIT REACHED'
        ELSE 'WITHIN LIMIT'
    END as limit_status
FROM user_subscriptions us
LEFT JOIN cp.ats_runs ar ON ar.user_id = us.user_id 
    AND ar.created_on AT TIME ZONE 'UTC' >= us.start_date_utc
GROUP BY us.user_id, us.plan_name, us.start_date_utc, us.max_ats_runs_per_month
ORDER BY us.user_id;

-- =====================================================
-- MONITORING QUERIES
-- =====================================================

-- Monitor ATS runs created before subscription start (indicates timing bug)
WITH user_subscriptions AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc,
        s.name as plan_name
    FROM cp.user_subscriptions us
    JOIN cp.subscriptions s ON us.subscription_id = s.id
    WHERE us.status = 'active'
)
SELECT 
    ar.id as ats_run_id,
    ar.user_id,
    ar.created_on AT TIME ZONE 'UTC' as created_on_utc,
    us.start_date_utc,
    us.plan_name,
    (us.start_date_utc - (ar.created_on AT TIME ZONE 'UTC')) as time_difference
FROM cp.ats_runs ar
JOIN user_subscriptions us ON ar.user_id = us.user_id
WHERE ar.created_on AT TIME ZONE 'UTC' < us.start_date_utc
ORDER BY ar.created_on DESC;

-- =====================================================
-- NOTES FOR PRODUCTION DEPLOYMENT
-- =====================================================
-- 1. The fix is in backend/src/subscriptions/subscriptions.service.ts
-- 2. Both canPerformAction() and getUsageStats() methods now use UTC-aware queries
-- 3. This matches the cover letter timezone fix already in production
-- 4. No database schema changes required
-- 5. Deploy the updated application code to production
-- 6. Monitor logs for "[Subscriptions] ATS Run Limit Check" messages
-- 7. Use the verification queries above to confirm correct behavior
