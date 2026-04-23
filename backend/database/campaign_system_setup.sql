-- Campaign System Database Migration
-- File: backend/database/campaign_system_setup.sql
-- Description: Sets up the complete campaign management system for bulk email campaigns
-- 
-- This migration:
-- 1. Extends existing cp.campaigns table with new columns
-- 2. Creates cp.campaign_recipients table for tracking individual recipients
-- 3. Creates cp.campaign_failed_deliveries table for failure logging
-- 4. Creates cp.campaign_audit_log table for audit trail
-- 5. Adds necessary indexes and constraints
-- 6. Creates cleanup functions for data retention
-- 7. Inserts campaign configuration keys

-- ============================================================================
-- PART 1: Extend existing cp.campaigns table with new columns
-- ============================================================================

-- Add campaign_type column
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS campaign_type VARCHAR(50);

-- Add subject column for email subject line
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS subject VARCHAR(150);

-- Add body_content column for email body
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS body_content TEXT;

-- Add target_audience column
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS target_audience VARCHAR(50);

-- Add location_filter column (JSONB for array of locations)
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS location_filter JSONB;

-- Add scheduling and execution timestamps
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS started_at TIMESTAMP;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS paused_at TIMESTAMP;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;

-- Add cancelled_by foreign key
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS cancelled_by BIGINT;

-- Add delivery metrics columns
ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS sent_count INTEGER DEFAULT 0;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS delivered_count INTEGER DEFAULT 0;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS failed_count INTEGER DEFAULT 0;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS opened_count INTEGER DEFAULT 0;

ALTER TABLE cp.campaigns
ADD COLUMN IF NOT EXISTS clicked_count INTEGER DEFAULT 0;

-- Add foreign key constraint for cancelled_by (if not exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'fk_campaigns_cancelled_by' 
        AND table_schema = 'cp' 
        AND table_name = 'campaigns'
    ) THEN
        ALTER TABLE cp.campaigns
        ADD CONSTRAINT fk_campaigns_cancelled_by
        FOREIGN KEY (cancelled_by) REFERENCES cp.users(id) ON DELETE SET NULL;
    END IF;
END $$;

-- ============================================================================
-- PART 2: Create cp.campaign_recipients table
-- ============================================================================

CREATE TABLE IF NOT EXISTS cp.campaign_recipients (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL,
    user_id BIGINT,
    email VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    queued_at TIMESTAMP,
    sent_at TIMESTAMP,
    delivered_at TIMESTAMP,
    opened_at TIMESTAMP,
    clicked_at TIMESTAMP,
    sendgrid_message_id VARCHAR(100),
    batch_number INTEGER,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campaign_recipients_campaign
        FOREIGN KEY (campaign_id) REFERENCES cp.campaigns(id) ON DELETE CASCADE,
    CONSTRAINT fk_campaign_recipients_user
        FOREIGN KEY (user_id) REFERENCES cp.users(id) ON DELETE SET NULL
);

-- Create indexes for campaign_recipients
CREATE INDEX IF NOT EXISTS idx_campaign_recipients_campaign_status 
    ON cp.campaign_recipients(campaign_id, status);

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_campaign_batch 
    ON cp.campaign_recipients(campaign_id, batch_number);

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_sendgrid_message_id 
    ON cp.campaign_recipients(sendgrid_message_id) 
    WHERE sendgrid_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_email
    ON cp.campaign_recipients(email);

-- ============================================================================
-- PART 3: Create cp.campaign_failed_deliveries table
-- ============================================================================

CREATE TABLE IF NOT EXISTS cp.campaign_failed_deliveries (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL,
    recipient_email VARCHAR(255) NOT NULL,
    failure_reason TEXT NOT NULL,
    failure_category VARCHAR(50) NOT NULL,
    error_code VARCHAR(50),
    raw_error JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campaign_failed_deliveries_campaign
        FOREIGN KEY (campaign_id) REFERENCES cp.campaigns(id) ON DELETE CASCADE
);

-- Create indexes for campaign_failed_deliveries
CREATE INDEX IF NOT EXISTS idx_campaign_failed_deliveries_campaign_category 
    ON cp.campaign_failed_deliveries(campaign_id, failure_category);

CREATE INDEX IF NOT EXISTS idx_campaign_failed_deliveries_created_at 
    ON cp.campaign_failed_deliveries(created_at);

-- ============================================================================
-- PART 4: Create cp.campaign_audit_log table
-- ============================================================================

CREATE TABLE IF NOT EXISTS cp.campaign_audit_log (
    id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL,
    admin_user_id BIGINT NOT NULL,
    action VARCHAR(50) NOT NULL,
    previous_status VARCHAR(20),
    new_status VARCHAR(20),
    details JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_campaign_audit_log_campaign
        FOREIGN KEY (campaign_id) REFERENCES cp.campaigns(id) ON DELETE CASCADE,
    CONSTRAINT fk_campaign_audit_log_admin
        FOREIGN KEY (admin_user_id) REFERENCES cp.users(id) ON DELETE CASCADE
);

-- Create indexes for campaign_audit_log
CREATE INDEX IF NOT EXISTS idx_campaign_audit_log_campaign_id 
    ON cp.campaign_audit_log(campaign_id);

CREATE INDEX IF NOT EXISTS idx_campaign_audit_log_created_at 
    ON cp.campaign_audit_log(created_at);

-- ============================================================================
-- PART 5: Add CHECK constraints
-- ============================================================================

-- Drop existing constraints if they exist (for idempotency)
ALTER TABLE cp.campaigns 
DROP CONSTRAINT IF EXISTS chk_campaign_status_new;

ALTER TABLE cp.campaigns 
DROP CONSTRAINT IF EXISTS chk_campaign_type;

ALTER TABLE cp.campaigns 
DROP CONSTRAINT IF EXISTS chk_target_audience;

ALTER TABLE cp.campaign_recipients 
DROP CONSTRAINT IF EXISTS chk_recipient_status;

ALTER TABLE cp.campaign_failed_deliveries 
DROP CONSTRAINT IF EXISTS chk_failure_category;

-- Add constraint for campaign status values (using new constraint name to avoid conflicts)
ALTER TABLE cp.campaigns 
ADD CONSTRAINT chk_campaign_status_new 
CHECK (
    status IS NULL 
    OR status::text IN ('0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 
                        'draft', 'scheduled', 'in_progress', 'paused', 'completed', 'failed', 'cancelled')
);

-- Add constraint for campaign type values
ALTER TABLE cp.campaigns 
ADD CONSTRAINT chk_campaign_type 
CHECK (
    campaign_type IS NULL 
    OR campaign_type IN ('welcome_email', 'newsletter', 'promotion', 're_engagement')
);

-- Add constraint for target audience values
ALTER TABLE cp.campaigns 
ADD CONSTRAINT chk_target_audience 
CHECK (
    target_audience IS NULL 
    OR target_audience IN ('all_users', 'active_subscribers', 'inactive_users')
);

-- Add constraint for recipient status values
ALTER TABLE cp.campaign_recipients 
ADD CONSTRAINT chk_recipient_status 
CHECK (
    status IN ('pending', 'queued', 'sent', 'delivered', 'failed', 'bounced', 'opened', 'clicked')
);

-- Add constraint for failure category values
ALTER TABLE cp.campaign_failed_deliveries 
ADD CONSTRAINT chk_failure_category 
CHECK (
    failure_category IN ('invalid_address', 'mailbox_full', 'server_timeout', 'rate_limited', 'bounced', 'spam_reported', 'other')
);

-- ============================================================================
-- PART 6: Create cleanup functions for data retention
-- ============================================================================

-- Function to cleanup old failed delivery logs (90 days retention)
CREATE OR REPLACE FUNCTION cp.cleanup_old_campaign_failed_deliveries()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM cp.campaign_failed_deliveries 
    WHERE created_at < NOW() - INTERVAL '90 days';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup old audit logs (1 year retention)
CREATE OR REPLACE FUNCTION cp.cleanup_old_campaign_audit_logs()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM cp.campaign_audit_log 
    WHERE created_at < NOW() - INTERVAL '1 year';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PART 7: Insert campaign configuration keys
-- ============================================================================

INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES 
    ('CAMPAIGN_BATCH_SIZE', '100', 'Number of recipients to process per batch in campaign execution', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CAMPAIGN_RATE_LIMIT', '50', 'Maximum emails per second rate limit for campaign sending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CAMPAIGN_CIRCUIT_BREAKER_THRESHOLD', '20', 'Failure percentage threshold to trigger circuit breaker (0-100)', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CAMPAIGN_SENDER_EMAIL', 'marketing@careerpanda.ai', 'Sender email address for campaign emails', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CAMPAIGN_SENDER_NAME', 'CareerPanda Team', 'Sender display name for campaign emails', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CAMPAIGN_FEATURE_ENABLED', 'true', 'Feature flag to enable/disable campaign functionality', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- PART 8: Create helper views for campaign metrics
-- ============================================================================

-- View for campaign summary with calculated metrics
CREATE OR REPLACE VIEW cp.campaign_summary AS
SELECT 
    c.id,
    c.name,
    c.campaign_type,
    c.status,
    c.scheduled_at,
    c.started_at,
    c.completed_at,
    c.user_count,
    c.sent_count,
    c.delivered_count,
    c.failed_count,
    c.opened_count,
    c.clicked_count,
    CASE 
        WHEN c.sent_count > 0 THEN ROUND((c.delivered_count::NUMERIC / c.sent_count) * 100, 2)
        ELSE 0 
    END AS delivery_rate,
    CASE 
        WHEN c.sent_count > 0 THEN ROUND((c.failed_count::NUMERIC / c.sent_count) * 100, 2)
        ELSE 0 
    END AS failure_rate,
    CASE 
        WHEN c.delivered_count > 0 THEN ROUND((c.opened_count::NUMERIC / c.delivered_count) * 100, 2)
        ELSE 0 
    END AS open_rate,
    CASE 
        WHEN c.delivered_count > 0 THEN ROUND((c.clicked_count::NUMERIC / c.delivered_count) * 100, 2)
        ELSE 0 
    END AS click_rate,
    c.created_by,
    c.created_on,
    c.updated_on
FROM cp.campaigns c;

-- View for failure breakdown by category
CREATE OR REPLACE VIEW cp.campaign_failure_breakdown AS
SELECT 
    campaign_id,
    failure_category,
    COUNT(*) AS failure_count,
    ROUND((COUNT(*)::NUMERIC / SUM(COUNT(*)) OVER (PARTITION BY campaign_id)) * 100, 2) AS percentage
FROM cp.campaign_failed_deliveries
GROUP BY campaign_id, failure_category;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Log migration completion
DO $$
BEGIN
    RAISE NOTICE 'Campaign system migration completed successfully';
    RAISE NOTICE 'Tables created/updated: cp.campaigns, cp.campaign_recipients, cp.campaign_failed_deliveries, cp.campaign_audit_log';
    RAISE NOTICE 'Views created: cp.campaign_summary, cp.campaign_failure_breakdown';
    RAISE NOTICE 'Configuration keys added to md.config_keys';
END $$;
