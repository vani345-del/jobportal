-- ============================================================================
-- Check User Subscriptions Status
-- ============================================================================
-- This script helps diagnose subscription issues after an upgrade
-- Replace USER_ID with the actual user ID
-- ============================================================================

-- Step 1: Check all subscriptions for a user (replace 123 with actual user_id)
SELECT 
    us.id,
    us.user_id,
    s.name AS plan_name,
    us.status,
    us.is_addon,
    us.trial_active,
    us.start_date,
    us.end_date,
    us.paid_amount,
    us.is_upgraded,
    us.upgraded_type,
    CASE 
        WHEN us.status = 'active' AND us.end_date < NOW() THEN '❌ SHOULD BE EXPIRED'
        WHEN us.status = 'active' THEN '✅ ACTIVE'
        WHEN us.status = 'expired' THEN '⏹️  EXPIRED'
        ELSE us.status
    END AS status_check,
    NOW() AS current_time
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = 123  -- REPLACE WITH YOUR USER ID
ORDER BY us.created_on DESC;

-- Step 2: Check for multiple active subscriptions (should only be 1 main + optional add-ons)
SELECT 
    user_id,
    COUNT(*) AS active_count,
    COUNT(CASE WHEN is_addon = false THEN 1 END) AS main_plans_count,
    COUNT(CASE WHEN is_addon = true THEN 1 END) AS addon_plans_count
FROM cp.user_subscriptions
WHERE user_id = 123  -- REPLACE WITH YOUR USER ID
  AND status = 'active'
GROUP BY user_id;

-- Step 3: Fix expired subscriptions that are still marked as active
UPDATE cp.user_subscriptions
SET status = 'expired'
WHERE user_id = 123  -- REPLACE WITH YOUR USER ID
  AND status = 'active'
  AND end_date < NOW();

-- Step 4: Verify the fix
SELECT 
    us.id,
    s.name AS plan_name,
    us.status,
    us.is_addon,
    us.start_date,
    us.end_date,
    us.max_resumes_download,
    us.remaining_resumes_download,
    us.max_cover_letters_download,
    us.remaining_cover_letters_download
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = 123  -- REPLACE WITH YOUR USER ID
  AND us.status = 'active'
ORDER BY us.is_addon ASC, us.created_on DESC;

-- ============================================================================
-- EXPECTED RESULT AFTER FIX:
-- ============================================================================
-- You should see:
-- 1. Only ONE main plan (is_addon = false) with status = 'active'
-- 2. Optional add-on plans (is_addon = true) with status = 'active'
-- 3. Old plans should have status = 'expired'
-- 4. The active main plan should show the NEW plan's limits
-- ============================================================================

-- ============================================================================
-- TROUBLESHOOTING:
-- ============================================================================
-- If you still see old limits:
-- 1. Check if the old subscription is still marked as 'active'
-- 2. Run the UPDATE query above to expire it
-- 3. Restart your backend server
-- 4. Refresh the frontend page (Ctrl+F5 or Cmd+Shift+R)
-- ============================================================================
