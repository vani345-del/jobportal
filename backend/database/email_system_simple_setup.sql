-- ============================================================
-- SendGrid Email Notification System - Simple Setup Migration
-- ============================================================
-- Purpose: Populate initial configuration keys for the SendGrid email system.
--          Email templates will be handled by the TypeORM migration.
--
-- Idempotency: This script is safe to run multiple times.
--   - Configuration keys: Uses ON CONFLICT (key) DO NOTHING to preserve
--     existing values (admin may have already configured API keys).
--
-- Requirements: 14.1, 14.2, 14.3, 14.4, 14.5
-- ============================================================

-- ============================================================
-- SECTION 1: Configuration Keys
-- ============================================================
-- Insert configuration keys into md.config_keys table.
-- These keys are used by EmailConfigService to configure the email system.
-- Uses ON CONFLICT DO NOTHING to preserve existing values.
-- ============================================================

-- SENDGRID_API_KEY: SendGrid API key for email delivery
-- Value is empty by default - admin must configure this in production
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'SENDGRID_API_KEY',
  '',
  'SendGrid API key for email delivery. Generate from SendGrid dashboard with Mail Send permission.',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- SENDGRID_SENDER_EMAIL: Verified sender email address
-- Default: hello@careerpanda.ai (must be verified in SendGrid)
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'SENDGRID_SENDER_EMAIL',
  'hello@careerpanda.ai',
  'Verified sender email address for all outgoing emails. Must be verified in SendGrid.',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- EMAIL_TEMPLATE_TYPE_ID: Template type ID for email templates
-- Value: 3 (email templates in md.templates table)
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'EMAIL_TEMPLATE_TYPE_ID',
  '3',
  'Template type ID used for transactional email templates in md.templates table.',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- EMAIL_QUEUE_ENABLED: Enable BullMQ queue processing
-- Value: true (enables asynchronous email processing via Redis/BullMQ)
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'EMAIL_QUEUE_ENABLED',
  'true',
  'Enable BullMQ queue processing for emails. Requires Redis. Set to false for inline processing.',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- EMAIL_EVENTS_GLOBAL_ENABLED: Global email notification toggle
-- Value: true (enables all email notifications system-wide)
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'EMAIL_EVENTS_GLOBAL_ENABLED',
  'true',
  'Global toggle for email notifications. Set to false to disable all email sending.',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- EMAIL_TEMPLATE_CACHE_TTL_SECONDS: Template cache TTL
-- Value: 300 (5 minutes cache for email templates)
INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
VALUES (
  'EMAIL_TEMPLATE_CACHE_TTL_SECONDS',
  '300',
  'Template cache TTL in seconds. Default: 300 (5 minutes).',
  NOW(),
  NOW()
) ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- MIGRATION COMPLETE
-- ============================================================
-- Configuration keys have been added.
-- Email templates will be created by running the TypeORM migration:
-- npm run migration:run
-- ============================================================