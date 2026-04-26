-- =====================================================
-- Set Subscription System to CONFIG MODE
-- =====================================================
-- This script:
-- 1. Creates the PAYMENT_UPGRADE_TYPE config key if it doesn't exist
-- 2. Sets it to 'config' mode
--
-- Config Mode Behavior:
-- - Users pay FULL price for upgrades (no proration)
-- - Remaining limits from old plan are MERGED with new plan limits
-- =====================================================

-- Insert or update PAYMENT_UPGRADE_TYPE to 'config' mode
INSERT INTO md.config_keys (key, value)
VALUES ('PAYMENT_UPGRADE_TYPE', 'config')
ON CONFLICT (key) 
DO UPDATE SET value = 'config';

-- Verify the configuration
SELECT 
    key, 
    value,
    CASE 
        WHEN value = 'config' THEN '✓ Config mode active - Full price billing with limit merging'
        WHEN value = 'payment' THEN '✓ Payment mode active - Prorated billing with fresh limits'
        ELSE '✗ Invalid value - will default to payment mode'
    END as status
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- =====================================================
-- EXPECTED OUTPUT:
-- key                  | value  | status
-- ---------------------|--------|----------------------------------------
-- PAYMENT_UPGRADE_TYPE | config | ✓ Config mode active - Full price billing with limit merging
-- =====================================================
