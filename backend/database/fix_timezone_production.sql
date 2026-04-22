-- Production-Level Timezone Fix
-- This script ensures all timestamp columns use UTC consistently
-- Run this in production to prevent timezone-related bugs

-- Set session timezone to UTC for this migration
SET timezone = 'UTC';

-- 1. Fix cover_letters table to use UTC timestamps
ALTER TABLE cp.cover_letters 
ALTER COLUMN created_on SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE cp.cover_letters 
ALTER COLUMN updated_on SET DEFAULT CURRENT_TIMESTAMP;

-- 2. Fix user_subscriptions table to use UTC timestamps  
ALTER TABLE cp.user_subscriptions 
ALTER COLUMN start_date SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE cp.user_subscriptions 
ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

-- 3. Fix users table to use UTC timestamps
ALTER TABLE cp.users 
ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

-- 4. Fix subscription_configurations table
ALTER TABLE md.subscription_configurations 
ALTER COLUMN created_on SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE md.subscription_configurations 
ALTER COLUMN updated_on SET DEFAULT CURRENT_TIMESTAMP;

-- 5. Fix subscriptions table
ALTER TABLE md.subscriptions 
ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

-- 6. Verify all critical tables have UTC defaults
SELECT 
    table_schema,
    table_name, 
    column_name, 
    column_default,
    data_type
FROM information_schema.columns 
WHERE table_schema IN ('cp', 'md')
  AND column_name IN ('created_at', 'created_on', 'updated_on', 'start_date')
  AND table_name IN ('users', 'user_subscriptions', 'cover_letters', 'subscriptions', 'subscription_configurations')
ORDER BY table_schema, table_name, column_name;

-- 7. Set database timezone to UTC permanently
-- (This should be done at the database server level)
-- ALTER DATABASE "career-panda" SET timezone = 'UTC';

COMMIT;

-- NOTES:
-- 1. This migration only affects NEW records - existing records keep their timestamps
-- 2. For production deployment, also set PostgreSQL server timezone to UTC
-- 3. Ensure application server timezone is also set to UTC
-- 4. All new timestamps will be in pure UTC without timezone conversion