-- ============================================================================
-- FIX: Insert or Update PAYMENT_UPGRADE_TYPE Configuration
-- ============================================================================
-- This script will ensure PAYMENT_UPGRADE_TYPE exists and is set to 'config'
-- ============================================================================

-- Step 1: Check if the key exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM md.config_keys WHERE key = 'PAYMENT_UPGRADE_TYPE') THEN
        RAISE NOTICE '✅ PAYMENT_UPGRADE_TYPE already exists';
    ELSE
        RAISE NOTICE '❌ PAYMENT_UPGRADE_TYPE does not exist - will be created';
    END IF;
END $$;

-- Step 2: Insert or Update the configuration
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
    'PAYMENT_UPGRADE_TYPE',
    'config',
    'Subscription upgrade mode: "payment" (prorated pricing + fresh limits) or "config" (full price + merged limits)',
    NOW(),
    NOW()
)
ON CONFLICT (key) 
DO UPDATE SET 
    value = 'config',
    updated_on = NOW();

-- Step 3: Verify the configuration
SELECT 
    id,
    key,
    value,
    description,
    created_on,
    updated_on,
    CASE 
        WHEN value = 'config' THEN '✅ CONFIG MODE - Full price + Merged limits'
        WHEN value = 'payment' THEN '⚠️  PAYMENT MODE - Prorated + Fresh limits'
        ELSE '❌ INVALID MODE'
    END AS mode_status
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- ============================================================================
-- EXPECTED OUTPUT:
-- ============================================================================
-- id  | key                   | value  | mode_status
-- ----|----------------------|--------|----------------------------------
-- XXX | PAYMENT_UPGRADE_TYPE | config | ✅ CONFIG MODE - Full price + Merged limits
-- ============================================================================

-- ============================================================================
-- NEXT STEPS:
-- ============================================================================
-- 1. RESTART your backend server after running this script
-- 2. Try upgrading a plan and check backend logs for:
--    - "UPGRADE MODE: CONFIG"
--    - "Amount Sent to Stripe: $XX.XX" (should be full price)
-- 3. If you still see prorated amounts, check:
--    - Backend server logs for the actual amount being sent
--    - Stripe dashboard to see what amount was charged
-- ============================================================================
