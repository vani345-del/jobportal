-- ============================================================================
-- SIMPLE FIX: Insert PAYMENT_UPGRADE_TYPE Configuration
-- ============================================================================
-- Run this in pgAdmin or any PostgreSQL client
-- ============================================================================

-- Insert the configuration (will fail if key already exists)
INSERT INTO md.config_keys (key, value, description)
VALUES (
    'PAYMENT_UPGRADE_TYPE',
    'config',
    'Subscription upgrade mode: "payment" (prorated) or "config" (full price + merged limits)'
)
ON CONFLICT (key) 
DO UPDATE SET 
    value = 'config',
    updated_on = NOW();

-- Verify it was inserted/updated
SELECT 
    id,
    key,
    value,
    description,
    created_on,
    updated_on
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- ============================================================================
-- EXPECTED OUTPUT:
-- ============================================================================
-- You should see one row with:
--   key = 'PAYMENT_UPGRADE_TYPE'
--   value = 'config'
-- ============================================================================

-- ============================================================================
-- NEXT STEPS:
-- ============================================================================
-- 1. RESTART your backend server: npm run start:dev
-- 2. Try upgrading a plan
-- 3. Check backend logs for: "UPGRADE MODE: CONFIG"
-- 4. Stripe should show FULL price (not prorated)
-- ============================================================================
