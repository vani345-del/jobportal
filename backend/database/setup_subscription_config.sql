-- =====================================================
-- Subscription System Configuration Setup
-- =====================================================
-- Purpose: Initialize PAYMENT_UPGRADE_TYPE configuration key
-- This key controls the upgrade mode for the subscription system:
--   - 'payment': Prorated billing with fresh limits
--   - 'config': Full-price billing with limit merging
--
-- Default: 'payment' mode
-- =====================================================

-- Insert PAYMENT_UPGRADE_TYPE configuration key
-- ON CONFLICT DO NOTHING ensures this is idempotent
INSERT INTO md.config_keys (key, value)
VALUES ('PAYMENT_UPGRADE_TYPE', 'payment')
ON CONFLICT (key) DO NOTHING;

-- Verify the configuration was inserted
SELECT key, value 
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- =====================================================
-- PRODUCTION DEPLOYMENT NOTES
-- =====================================================
-- 
-- 1. This migration must be run BEFORE deploying the updated backend code
-- 2. To run this migration in production:
--    psql -h <host> -U <user> -d <database> -f backend/database/setup_subscription_config.sql
-- 
-- 3. To change the upgrade mode after deployment:
--    UPDATE md.config_keys SET value = 'config' WHERE key = 'PAYMENT_UPGRADE_TYPE';
--    (No code deployment required)
-- 
-- 4. Valid values: 'payment' or 'config'
-- 5. Invalid values will default to 'payment' mode
-- 
-- =====================================================
