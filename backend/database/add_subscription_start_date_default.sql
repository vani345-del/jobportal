-- Add Database Default for Subscription start_date
-- This script adds a CURRENT_TIMESTAMP default to the start_date column
-- to ensure new subscriptions get database-generated timestamps instead of
-- JavaScript-generated timestamps (which have timezone conversion issues).

-- PROBLEM: TypeORM's default: () => "CURRENT_TIMESTAMP" doesn't actually set
-- a database default - it only tells TypeORM to use DEFAULT in INSERT statements.
-- But if the column doesn't have a database default, PostgreSQL will insert NULL.

-- SOLUTION: Add a database-level default using ALTER TABLE

-- Step 1: Check current column definition
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'cp'
AND table_name = 'user_subscriptions'
AND column_name = 'start_date';

-- Step 2: Add default to start_date column
ALTER TABLE cp.user_subscriptions
ALTER COLUMN start_date SET DEFAULT CURRENT_TIMESTAMP;

-- Step 3: Verify the default was added
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'cp'
AND table_name = 'user_subscriptions'
AND column_name = 'start_date';

-- Step 4: Test the default by creating a test subscription (optional)
-- Uncomment to test:
-- DO $
-- DECLARE
--     test_user_id INTEGER;
--     test_sub_id INTEGER;
-- BEGIN
--     -- Get a test user (first user in database)
--     SELECT id INTO test_user_id FROM cp.users LIMIT 1;
--     
--     -- Insert test subscription without specifying start_date
--     INSERT INTO cp.user_subscriptions (user_id, subscription_id, end_date, status, trial_active)
--     VALUES (test_user_id, 1, NOW() + INTERVAL '30 days', 'active', false)
--     RETURNING id INTO test_sub_id;
--     
--     -- Verify start_date was set by database default
--     RAISE NOTICE 'Test subscription created with ID: %', test_sub_id;
--     
--     -- Show the test subscription
--     PERFORM * FROM cp.user_subscriptions WHERE id = test_sub_id;
--     
--     -- Clean up test subscription
--     DELETE FROM cp.user_subscriptions WHERE id = test_sub_id;
--     RAISE NOTICE 'Test subscription deleted';
-- END $;

-- NOTES:
-- 1. This script is idempotent - it can be run multiple times safely
-- 2. The default only affects NEW rows - existing rows are not modified
-- 3. This must be run BEFORE the fix_subscription_timing.sql migration
-- 4. After this change, TypeORM's @CreateDateColumn will work correctly
