-- Drop Campaign Tracking Tables Migration
-- File: backend/database/drop_campaign_tracking_tables.sql
--
-- Removes the three local campaign tracking tables that have been replaced
-- by SendGrid-native tracking and aggregate counts on the campaigns table.
--
-- IMPORTANT: Run this ONLY after deploying the code changes that stop
-- writing to these tables. The code must be deployed and verified first.
--
-- Safe to run multiple times (IF EXISTS guards on all statements).

-- ============================================================================
-- STEP 1: Drop views that reference the removed tables
-- ============================================================================

DROP VIEW IF EXISTS cp.campaign_failure_breakdown;

-- ============================================================================
-- STEP 2: Drop indexes (dropped automatically with tables, explicit for clarity)
-- ============================================================================

DROP INDEX IF EXISTS cp.idx_campaign_recipients_campaign_status;
DROP INDEX IF EXISTS cp.idx_campaign_recipients_campaign_batch;
DROP INDEX IF EXISTS cp.idx_campaign_recipients_sendgrid_message_id;
DROP INDEX IF EXISTS cp.idx_campaign_recipients_email;

DROP INDEX IF EXISTS cp.idx_campaign_failed_deliveries_campaign_category;
DROP INDEX IF EXISTS cp.idx_campaign_failed_deliveries_created_at;

DROP INDEX IF EXISTS cp.idx_campaign_audit_log_campaign_id;
DROP INDEX IF EXISTS cp.idx_campaign_audit_log_created_at;

-- ============================================================================
-- STEP 3: Drop the three tables
-- Order matters: child tables (referencing campaigns) must be dropped first.
-- CASCADE handles any remaining FK references.
-- ============================================================================

DROP TABLE IF EXISTS cp.campaign_recipients CASCADE;
DROP TABLE IF EXISTS cp.campaign_failed_deliveries CASCADE;
DROP TABLE IF EXISTS cp.campaign_audit_log CASCADE;

-- ============================================================================
-- STEP 4: Drop cleanup functions that referenced the removed tables
-- ============================================================================

DROP FUNCTION IF EXISTS cp.cleanup_old_campaign_failed_deliveries();
DROP FUNCTION IF EXISTS cp.cleanup_old_campaign_audit_logs();

-- ============================================================================
-- DONE
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE 'Campaign tracking tables dropped successfully';
  RAISE NOTICE 'Removed: cp.campaign_recipients, cp.campaign_failed_deliveries, cp.campaign_audit_log';
  RAISE NOTICE 'Removed view: cp.campaign_failure_breakdown';
  RAISE NOTICE 'Removed functions: cleanup_old_campaign_failed_deliveries, cleanup_old_campaign_audit_logs';
END $$;
