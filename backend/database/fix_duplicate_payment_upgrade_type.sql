-- =====================================================
-- Fix Duplicate PAYMENT_UPGRADE_TYPE Entries
-- =====================================================
-- This script removes duplicate PAYMENT_UPGRADE_TYPE entries
-- and keeps only one with value 'config'
-- =====================================================

-- Step 1: Check current duplicates
SELECT 
    id, 
    key, 
    value, 
    created_on,
    updated_on
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE'
ORDER BY id;

-- Step 2: Keep only the FIRST entry and delete the rest
-- This uses a subquery to identify duplicates
DELETE FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE'
AND id NOT IN (
    SELECT MIN(id) 
    FROM md.config_keys 
    WHERE key = 'PAYMENT_UPGRADE_TYPE'
);

-- Step 3: Update the remaining entry to 'config' value
UPDATE md.config_keys 
SET 
    value = 'config',
    description = 'Controls subscription upgrade mode: payment (prorated billing with fresh limits) or config (full price with merged limits)',
    updated_on = CURRENT_TIMESTAMP
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Step 4: Verify the fix
SELECT 
    id, 
    key, 
    value,
    description,
    created_on,
    updated_on,
    CASE 
        WHEN value = 'config' THEN '✓ Config mode - Full price with merged limits'
        WHEN value = 'payment' THEN '✓ Payment mode - Prorated billing with fresh limits'
        ELSE '✗ Invalid value'
    END as status
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Step 5: Count to ensure only ONE entry exists
SELECT COUNT(*) as total_entries
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- =====================================================
-- EXPECTED OUTPUT:
-- Step 4 should show exactly ONE row with:
-- - key: PAYMENT_UPGRADE_TYPE
-- - value: config
-- - status: ✓ Config mode - Full price with merged limits
--
-- Step 5 should show:
-- total_entries: 1
-- =====================================================
