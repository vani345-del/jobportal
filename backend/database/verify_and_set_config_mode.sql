-- ============================================================================
-- Verify and Set Config Mode for Subscription Upgrades
-- ============================================================================
-- This script checks the current PAYMENT_UPGRADE_TYPE setting and sets it to 'config'
-- 
-- MODE COMPARISON:
-- ================
-- 
-- PAYMENT MODE (value = 'payment'):
--   - Prorated pricing: User pays only the difference (new_price - unused_credit)
--   - Fresh limits: Old remaining limits are discarded, new limits start fresh
--   - Example: Upgrade from $10 Basic (5 days used) to $20 Premium
--     → Pay: $20 - ($10 * 25/30) = $11.67
--     → Limits: Start fresh with Premium limits
--
-- CONFIG MODE (value = 'config'):
--   - Full pricing: User pays the complete new plan price (no proration)
--   - Merged limits: Old remaining limits + new plan max limits
--   - Example: Upgrade from $10 Basic (5 days used, 3 resumes left) to $20 Premium (10 resumes)
--     → Pay: $20 (full price)
--     → Limits: 3 (remaining) + 10 (new max) = 13 total resumes
--
-- ============================================================================

-- Step 1: Check current setting
SELECT 
    key,
    value AS current_mode,
    description,
    CASE 
        WHEN value = 'payment' THEN '❌ PAYMENT MODE (Prorated + Fresh Limits)'
        WHEN value = 'config' THEN '✅ CONFIG MODE (Full Price + Merged Limits)'
        ELSE '⚠️  UNKNOWN MODE'
    END AS mode_description
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Step 2: Set to CONFIG mode (uncomment to execute)
-- UPDATE md.config_keys 
-- SET value = 'config' 
-- WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Step 3: Verify the change (uncomment to execute after update)
-- SELECT 
--     key,
--     value AS new_mode,
--     description,
--     updated_at
-- FROM md.config_keys 
-- WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- ============================================================================
-- IMPORTANT NOTES:
-- ============================================================================
-- 1. Add-ons are NEVER prorated - they always charge full price
-- 2. Add-ons are EXCLUDED from upgrade calculations (only main plan is considered)
-- 3. This setting only affects MAIN PLAN upgrades (is_addon=false)
-- 4. Backend logs will show: "UPGRADE MODE: PAYMENT" or "UPGRADE MODE: CONFIG"
-- 5. To switch back to payment mode: UPDATE md.config_keys SET value = 'payment' WHERE key = 'PAYMENT_UPGRADE_TYPE';
-- ============================================================================
