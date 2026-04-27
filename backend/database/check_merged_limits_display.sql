-- ============================================================================
-- CHECK MERGED LIMITS DISPLAY ISSUE
-- ============================================================================
-- This script helps debug why the billing page shows wrong limits
-- ============================================================================

-- Replace YOUR_USER_ID with your actual user ID
\set user_id 284

-- STEP 1: Check your active subscription in database
-- ============================================================================
SELECT 
    us.id as subscription_id,
    s.name as plan_name,
    us.status,
    us.start_date,
    us.end_date,
    us.is_addon,
    us.is_upgraded,
    us.upgraded_type,
    -- Max limits (snapshot from plan)
    us.max_resumes_download,
    us.max_cover_letters_download,
    us.max_ats_checks,
    -- Remaining limits (what user can still use)
    us.remaining_resumes_download,
    us.remaining_cover_letters_download,
    us.remaining_ats_checks,
    -- Calculated: How much has been used
    (us.max_resumes_download - us.remaining_resumes_download) as resumes_used,
    (us.max_cover_letters_download - us.remaining_cover_letters_download) as cover_letters_used,
    (us.max_ats_checks - us.remaining_ats_checks) as ats_checks_used
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = :user_id
  AND us.status = 'active'
ORDER BY us.start_date DESC;

-- STEP 2: What the API should return
-- ============================================================================
-- This shows what /api/subscriptions/usage should return

WITH active_subs AS (
    SELECT 
        us.max_resumes_download,
        us.max_cover_letters_download,
        us.max_ats_checks,
        us.remaining_resumes_download,
        us.remaining_cover_letters_download,
        us.remaining_ats_checks
    FROM cp.user_subscriptions us
    WHERE us.user_id = :user_id
      AND us.status = 'active'
)
SELECT 
    -- Aggregated max limits
    SUM(max_resumes_download) as total_max_resumes,
    SUM(max_cover_letters_download) as total_max_cover_letters,
    SUM(max_ats_checks) as total_max_ats,
    -- Aggregated remaining limits
    SUM(remaining_resumes_download) as total_remaining_resumes,
    SUM(remaining_cover_letters_download) as total_remaining_cover_letters,
    SUM(remaining_ats_checks) as total_remaining_ats,
    -- Calculated: How much has been used
    (SUM(max_resumes_download) - SUM(remaining_resumes_download)) as resumes_used,
    (SUM(max_cover_letters_download) - SUM(remaining_cover_letters_download)) as cover_letters_used,
    (SUM(max_ats_checks) - SUM(remaining_ats_checks)) as ats_checks_used
FROM active_subs;

-- STEP 3: What the billing page should display
-- ============================================================================
-- Format: "X out of Y" where X = used, Y = max

WITH active_subs AS (
    SELECT 
        us.max_resumes_download,
        us.max_cover_letters_download,
        us.max_ats_checks,
        us.remaining_resumes_download,
        us.remaining_cover_letters_download,
        us.remaining_ats_checks
    FROM cp.user_subscriptions us
    WHERE us.user_id = :user_id
      AND us.status = 'active'
),
aggregated AS (
    SELECT 
        SUM(max_resumes_download) as total_max_resumes,
        SUM(max_cover_letters_download) as total_max_cover_letters,
        SUM(max_ats_checks) as total_max_ats,
        SUM(remaining_resumes_download) as total_remaining_resumes,
        SUM(remaining_cover_letters_download) as total_remaining_cover_letters,
        SUM(remaining_ats_checks) as total_remaining_ats
    FROM active_subs
)
SELECT 
    -- Resumes
    (total_max_resumes - total_remaining_resumes) || ' out of ' || total_max_resumes as resumes_display,
    total_remaining_resumes as resumes_remaining,
    -- Cover Letters
    (total_max_cover_letters - total_remaining_cover_letters) || ' out of ' || total_max_cover_letters as cover_letters_display,
    total_remaining_cover_letters as cover_letters_remaining,
    -- ATS Checks
    (total_max_ats - total_remaining_ats) || ' out of ' || total_max_ats as ats_checks_display,
    total_remaining_ats as ats_checks_remaining
FROM aggregated;

-- STEP 4: Check if limits were merged correctly
-- ============================================================================
-- This shows the upgrade history

SELECT 
    us.id,
    s.name as plan_name,
    us.status,
    us.is_upgraded,
    us.upgraded_type,
    us.start_date,
    us.end_date,
    us.remaining_resumes_download,
    us.remaining_cover_letters_download,
    us.remaining_ats_checks,
    CASE 
        WHEN us.status = 'expired' AND us.is_upgraded = true THEN 'OLD PLAN (expired during upgrade)'
        WHEN us.status = 'active' THEN 'CURRENT PLAN (active)'
        ELSE 'OTHER'
    END as plan_status
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = :user_id
ORDER BY us.start_date DESC
LIMIT 5;

-- STEP 5: Expected behavior in config mode
-- ============================================================================
-- Example scenario:
-- 1. User has Basic plan: 5 resumes max, 3 remaining
-- 2. User upgrades to Premium: 10 resumes max
-- 3. In config mode: remaining = 3 + 10 = 13
-- 4. Display should show: "0 out of 10" (because max is from plan, not merged)
-- 5. But user can actually use 13 resumes (the remaining count)
--
-- The confusion is:
-- - max_resumes_download = 10 (from Premium plan)
-- - remaining_resumes_download = 13 (merged: 3 old + 10 new)
-- - current = max - remaining = 10 - 13 = -3 (WRONG!)
--
-- The fix:
-- - We should NOT show max from plan
-- - We should show the TOTAL AVAILABLE which is the remaining
-- - Display: "0 out of 13" (0 used, 13 available)
