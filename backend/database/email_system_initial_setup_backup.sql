-- ============================================================
-- SendGrid Email Notification System - Initial Setup Migration
-- ============================================================
-- Purpose: Populate initial configuration keys and email templates
--          for the SendGrid email notification system.
--
-- Idempotency: This script is safe to run multiple times.
--   - Configuration keys: Uses ON CONFLICT (key) DO NOTHING to preserve
--     existing values (admin may have already configured API keys).
--   - Email templates: Uses ON CONFLICT (custom_tag, template_role) DO UPDATE
--     to update template content on re-run while preserving template IDs.
--
-- Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7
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
-- SECTION 2: Email Templates
-- ============================================================
-- Insert email templates into md.templates table.
-- Templates are organized by role: ADMIN, STUDENT, AUTHOR, CONSULTANT, AGENT
-- Uses ON CONFLICT (custom_tag, template_role) DO UPDATE to update content on re-run.
-- ============================================================

-- ============================================================
-- ADMIN NOTIFICATION TEMPLATES
-- ============================================================

-- ADMIN_REFERRAL_REQUEST_SUBMITTED: Notify admins of new referral request
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Referral Request Submitted',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Referral Request Submitted</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New Referral Request Submitted</h2>
      <p>A new employee referral request has been submitted and requires your attention.</p>
      
      <div class="info-box">
        <p><strong>Submitted by:</strong> {{name}}</p>
        <p><strong>Email:</strong> {{email}}</p>
        <p><strong>Company:</strong> {{company_name}}</p>
        <p><strong>Job Title:</strong> {{job_title}}</p>
      </div>
      
      <p>Please review this request and take appropriate action in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/referrals" class="button">View Request in Admin Panel</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New Referral Request Submitted',
  'ADMIN_REFERRAL_REQUEST_SUBMITTED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_NEW_AUTHOR_REQUEST: Notify admins of new author role request
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - New Author Request',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Author Role Request</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New Author Role Request</h2>
      <p>A user has requested author role access and requires your review.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Email:</strong> {{email}}</p>
        <p><strong>User ID:</strong> {{user_id}}</p>
      </div>
      
      <p>Please review this request and approve or deny the author role access in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/users" class="button">Review Request in Admin Panel</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New Author Role Request',
  'ADMIN_NEW_AUTHOR_REQUEST',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- ADMIN_NEW_CONSULTANT_REQUEST: Notify admins of new consultant role request
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - New Consultant Request',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Consultant Role Request</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New Consultant Role Request</h2>
      <p>A user has requested consultant role access and requires your review.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Email:</strong> {{email}}</p>
        <p><strong>User ID:</strong> {{user_id}}</p>
      </div>
      
      <p>Please review this request and approve or deny the consultant role access in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/users" class="button">Review Request in Admin Panel</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New Consultant Role Request',
  'ADMIN_NEW_CONSULTANT_REQUEST',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_ARTICLE_SUBMITTED: Notify admins of new article submission
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Article Submitted',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Article Submitted for Review</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New Article Submitted for Review</h2>
      <p>A new article has been submitted and is ready for your review.</p>
      
      <div class="info-box">
        <p><strong>Author:</strong> {{author_name}}</p>
        <p><strong>Article Title:</strong> {{article_title}}</p>
      </div>
      
      <p>Please review this article and approve or request revisions in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/articles" class="button">Review Article in Admin Panel</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New Article Submitted for Review',
  'ADMIN_ARTICLE_SUBMITTED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_NEW_USER_REGISTERED: Notify admins of new user registration
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - New User Registered',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New User Registration</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New User Registration</h2>
      <p>A new user has registered on the CareerPanda platform.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Email:</strong> {{email}}</p>
        <p><strong>Plan:</strong> {{plan_name}}</p>
      </div>
      
      <p>You can view the user profile and activity in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/users" class="button">View User Profile</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New User Registration',
  'ADMIN_NEW_USER_REGISTERED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_PLAN_PURCHASED: Notify admins of plan purchase
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Plan Purchase Notification',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Plan Purchase Notification</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Plan Purchase Notification</h2>
      <p>A user has purchased a plan on the CareerPanda platform.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Plan:</strong> {{plan_name}}</p>
        <p><strong>Amount:</strong> ${{amount}}</p>
      </div>
      
      <p>You can view the transaction details and user activity in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/transactions" class="button">View Transaction Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Plan Purchase Notification',
  'ADMIN_PLAN_PURCHASED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_REFUND_REQUEST_RECEIVED: Notify admins of refund request
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Refund Request Received',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Refund Request Received</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Refund Request Received</h2>
      <p>A refund request has been submitted and requires your attention.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Refund Amount:</strong> ${{refund_amount}}</p>
      </div>
      
      <p>Please review this refund request and process it accordingly in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/refunds" class="button">Process Refund Request</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Refund Request Received',
  'ADMIN_REFUND_REQUEST_RECEIVED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_REFUND_PROCESSED: Notify admins of processed refund
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Refund Processed Successfully',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Refund Processed Successfully</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>✅ Refund Processed Successfully</h2>
      <p>A refund has been successfully processed.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Refund Amount:</strong> ${{refund_amount}}</p>
        <p><strong>Status:</strong> Completed</p>
      </div>
      
      <p>The refund has been issued and the user has been notified. You can view the transaction details in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/transactions" class="button">View Transaction Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Refund Processed Successfully',
  'ADMIN_REFUND_PROCESSED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_WITHDRAWAL_REQUESTED: Notify admins of withdrawal request
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Withdrawal Request Received',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Withdrawal Request Received</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Withdrawal Request Received</h2>
      <p>A withdrawal request has been submitted and requires your attention.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Withdrawal Amount:</strong> ${{withdrawal_amount}}</p>
      </div>
      
      <p>Please review this withdrawal request and process it accordingly in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/withdrawals" class="button">Process Withdrawal Request</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Withdrawal Request Received',
  'ADMIN_WITHDRAWAL_REQUESTED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_WITHDRAWAL_PROCESSED: Notify admins of processed withdrawal
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - Withdrawal Processed Successfully',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Withdrawal Processed Successfully</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>✅ Withdrawal Processed Successfully</h2>
      <p>A withdrawal has been successfully processed.</p>
      
      <div class="info-box">
        <p><strong>User Name:</strong> {{name}}</p>
        <p><strong>Withdrawal Amount:</strong> ${{withdrawal_amount}}</p>
        <p><strong>Status:</strong> Completed</p>
      </div>
      
      <p>The withdrawal has been issued and the user has been notified. You can view the transaction details in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/transactions" class="button">View Transaction Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Withdrawal Processed Successfully',
  'ADMIN_WITHDRAWAL_PROCESSED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ADMIN_NEW_CONSULTATION_BOOKED: Notify admins of new consultation booking
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Admin - New Consultation Booked',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Consultation Booked</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>New Consultation Booked</h2>
      <p>A new consultation has been booked on the platform.</p>
      
      <div class="info-box">
        <p><strong>Student:</strong> {{student_name}}</p>
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Date:</strong> {{consultation_date}}</p>
        <p><strong>Time:</strong> {{consultation_time}}</p>
      </div>
      
      <p>You can view the booking details and manage the consultation in the admin panel.</p>
      
      <center>
        <a href="https://careerpanda.ai/admin/consultations" class="button">View Booking Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Admin Notification</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'New Consultation Booked',
  'ADMIN_NEW_CONSULTATION_BOOKED',
  'ADMIN',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- ============================================================
-- STUDENT NOTIFICATION TEMPLATES
-- ============================================================

-- STUDENT_WELCOME: Welcome new users to CareerPanda
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Welcome',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to CareerPanda! 🎉</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .welcome-box { background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <div class="welcome-box">
        <h2 style="margin: 0; color: white;">Welcome to CareerPanda, {{first_name}}! 🎉</h2>
        <p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Your career journey starts here</p>
      </div>
      
      <p>Hi {{name}},</p>
      <p>Welcome to CareerPanda! We''re excited to help you accelerate your career with our comprehensive suite of tools and resources.</p>
      
      <p><strong>Here''s what you can do:</strong></p>
      <ul>
        <li>🎯 Get personalized job matches</li>
        <li>📄 Generate tailored resumes and cover letters</li>
        <li>📊 Check your ATS compatibility score</li>
        <li>🤝 Connect with industry consultants</li>
        <li>🔗 Access employee referral opportunities</li>
      </ul>
      
      <center>
        <a href="https://careerpanda.ai/dashboard" class="button">Get Started</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>Welcome to CareerPanda!</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Welcome to CareerPanda! 🎉',
  'STUDENT_WELCOME',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_REFERRAL_REQUEST_RECEIVED: Confirm referral request received
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Referral Request Received',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Referral Request is Being Processed</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Referral Request Received! ✅</h2>
      <p>Hi {{name}},</p>
      <p>We''ve received your referral request and our team is working on it.</p>
      
      <div class="info-box">
        <p><strong>Company:</strong> {{company_name}}</p>
        <p><strong>Position:</strong> {{job_title}}</p>
        <p><strong>Status:</strong> Under Review</p>
      </div>
      
      <p>We''ll connect you with employees at {{company_name}} who can provide referrals for the {{job_title}} position. You''ll receive an update within 2-3 business days.</p>
      
      <center>
        <a href="https://careerpanda.ai/referrals" class="button">View Request Status</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Referral Team</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Your Referral Request is Being Processed',
  'STUDENT_REFERRAL_REQUEST_RECEIVED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_NEW_REFERRAL_ADDED: Notify when someone uses referral code
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - New Referral Added',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Someone Used Your Referral Code! 🎉</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .success-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <div class="success-box">
        <h2 style="margin: 0; color: white;">🎉 Great News!</h2>
        <p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Someone used your referral code</p>
      </div>
      
      <p>Hi {{name}},</p>
      <p>Congratulations! Someone just signed up using your referral code <strong>{{referral_code}}</strong>.</p>
      
      <p>Keep sharing your referral code to help more people discover CareerPanda and earn rewards!</p>
      
      <center>
        <a href="https://careerpanda.ai/referrals" class="button">View Referral Dashboard</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Referral Program</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Someone Used Your Referral Code! 🎉',
  'STUDENT_NEW_REFERRAL_ADDED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- STUDENT_CONSULTATION_BOOKED: Confirm consultation booking
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Consultation Booked',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Booked Successfully</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Consultation Booked Successfully! ✅</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation has been confirmed. We''re excited to help you advance your career!</p>
      
      <div class="info-box">
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Date:</strong> {{consultation_date}}</p>
        <p><strong>Time:</strong> {{consultation_time}}</p>
      </div>
      
      <p>Please make sure to join the session on time. You''ll receive a reminder email 24 hours before your consultation.</p>
      
      <center>
        <a href="https://careerpanda.ai/consultations" class="button">View Booking Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultations</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Consultation Booked Successfully',
  'STUDENT_CONSULTATION_BOOKED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_CONSULTATION_PAYMENT_DETAILS: Payment confirmation
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Consultation Payment Details',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Payment Confirmation</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #f9fafb; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .button:hover { background: #4338CA; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>Payment Confirmed! 💳</h2>
      <p>Hi {{name}},</p>
      <p>Your payment has been successfully processed.</p>
      
      <div class="info-box">
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Amount Paid:</strong> ${{amount}}</p>
        <p><strong>Status:</strong> Confirmed</p>
      </div>
      
      <p>Your consultation is now fully booked and confirmed. We''ll send you a reminder before your session.</p>
      
      <center>
        <a href="https://careerpanda.ai/receipts" class="button">View Receipt</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Billing</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p>
      <p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Consultation Payment Confirmation',
  'STUDENT_CONSULTATION_PAYMENT_DETAILS',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- STUDENT_CONSULTATION_CANCELLED: Consultation cancellation
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Consultation Cancelled',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Consultation Cancelled</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; } .info-box p { margin: 8px 0; } .info-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>Consultation Cancelled</h2><p>Hi {{name}},</p><p>Your consultation has been cancelled.</p><div class="info-box"><p><strong>Consultant:</strong> {{consultant_name}}</p><p><strong>Original Date:</strong> {{consultation_date}}</p><p><strong>Status:</strong> Cancelled</p></div><p>If you paid for this consultation, a refund will be processed within 3-5 business days. You can book another consultation anytime.</p><center><a href="https://careerpanda.ai/consultations" class="button">Book Another Consultation</a></center></div><div class="footer"><p><strong>CareerPanda Consultations</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Consultation Cancelled',
  'STUDENT_CONSULTATION_CANCELLED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_CONSULTATION_COMPLETED_FEEDBACK_THANKS: Thank you for feedback
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Consultation Feedback Thanks',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Thank You for Your Feedback!</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .thanks-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="thanks-box"><h2 style="margin: 0; color: white;">Thank You! 🙏</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Your feedback helps us improve</p></div><p>Hi {{name}},</p><p>Thank you for sharing your feedback about your consultation with {{consultant_name}} on {{consultation_date}}.</p><p>Your input helps us maintain the quality of our consultation services and ensures other users have great experiences too.</p><center><a href="https://careerpanda.ai/consultations" class="button">Book Another Consultation</a></center></div><div class="footer"><p><strong>CareerPanda Consultations</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Thank You for Your Feedback!',
  'STUDENT_CONSULTATION_COMPLETED_FEEDBACK_THANKS',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_REFUND_PROCESSED: Refund confirmation
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Refund Processed',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Refund Processed Successfully</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .info-box { background: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; } .info-box p { margin: 8px 0; } .info-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>✅ Refund Processed Successfully</h2><p>Hi {{name}},</p><p>Your refund has been processed and will appear in your account within 3-5 business days.</p><div class="info-box"><p><strong>Refund Amount:</strong> ${{refund_amount}}</p><p><strong>Status:</strong> Processed</p><p><strong>Expected in Account:</strong> 3-5 business days</p></div><p>If you have any questions about this refund, please contact our support team.</p><center><a href="https://careerpanda.ai/transactions" class="button">View Transaction Details</a></center></div><div class="footer"><p><strong>CareerPanda Billing</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Refund Processed Successfully',
  'STUDENT_REFUND_PROCESSED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- STUDENT_PLAN_PURCHASED: Plan purchase confirmation
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Plan Purchased',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to {{plan_name}}! 🎉</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .plan-box { background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="plan-box"><h2 style="margin: 0; color: white;">Welcome to {{plan_name}}! 🎉</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Your premium features are now active</p></div><p>Hi {{name}},</p><p>Congratulations! Your {{plan_name}} plan is now active and you have access to all premium features.</p><p><strong>What''s included:</strong></p><ul><li>🎯 Unlimited job matches</li><li>📄 Premium resume and cover letter templates</li><li>📊 Advanced ATS scoring</li><li>🤝 Priority consultant bookings</li><li>🔗 Enhanced referral opportunities</li></ul><center><a href="https://careerpanda.ai/dashboard" class="button">Explore Features</a></center></div><div class="footer"><p><strong>CareerPanda Premium</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Welcome to {{plan_name}}! 🎉',
  'STUDENT_PLAN_PURCHASED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_PLAN_EXPIRED: Plan expiration notification
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Plan Expired',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Your Plan Has Expired</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .warning-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; } .warning-box p { margin: 8px 0; } .warning-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>Your Plan Has Expired</h2><p>Hi {{name}},</p><p>Your {{plan_name}} plan expired on {{expiration_date}}. You now have access to our free tier features.</p><div class="warning-box"><p><strong>What changed:</strong></p><p>• Limited job matches per month</p><p>• Basic resume templates only</p><p>• Standard ATS scoring</p><p>• Limited consultant access</p></div><p>Renew your plan to restore full access to all premium features and continue accelerating your career growth.</p><center><a href="https://careerpanda.ai/plans" class="button">Renew Plan</a></center></div><div class="footer"><p><strong>CareerPanda Billing</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Your Plan Has Expired',
  'STUDENT_PLAN_EXPIRED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_JOB_MATCH_READY: Job match notification
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Job Match Ready',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>New Job Match: {{job_title}}</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .job-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; } .job-box h3 { margin: 0 0 8px 0; color: white; font-size: 20px; } .job-box p { margin: 8px 0; color: white; opacity: 0.9; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>🎯 New Job Match Found!</h2><p>Hi {{name}},</p><p>Great news! We found a job that matches your profile and preferences.</p><div class="job-box"><h3>{{job_title}}</h3><p><strong>Company:</strong> {{company_name}}</p><p>This position aligns with your skills and career goals.</p></div><p>Don''t wait too long - great opportunities get filled quickly!</p><center><a href="https://careerpanda.ai/jobs" class="button">View Job Details</a></center></div><div class="footer"><p><strong>CareerPanda Job Matching</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'New Job Match: {{job_title}}',
  'STUDENT_JOB_MATCH_READY',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- STUDENT_COVER_LETTER_GENERATED: Cover letter ready
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Cover Letter Generated',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Your Cover Letter is Ready! 📄</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .success-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="success-box"><h2 style="margin: 0; color: white;">📄 Cover Letter Ready!</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Tailored for {{job_title}} at {{company_name}}</p></div><p>Hi {{name}},</p><p>Your personalized cover letter has been generated and is ready for download!</p><p>This cover letter is specifically tailored for the {{job_title}} position at {{company_name}} and highlights your most relevant skills and experience.</p><center><a href="https://careerpanda.ai/documents" class="button">Download Cover Letter</a></center></div><div class="footer"><p><strong>CareerPanda Document Generator</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Your Cover Letter is Ready! 📄',
  'STUDENT_COVER_LETTER_GENERATED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_RESUME_GENERATED: Resume ready
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - Resume Generated',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Your Resume is Ready! 📄</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .success-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="success-box"><h2 style="margin: 0; color: white;">📄 Resume Ready!</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">Professional and ATS-optimized</p></div><p>Hi {{name}},</p><p>Your professional resume has been generated and is ready for download!</p><p>This resume is formatted to pass ATS systems and highlights your skills and experience in the best possible way.</p><center><a href="https://careerpanda.ai/documents" class="button">Download Resume</a></center></div><div class="footer"><p><strong>CareerPanda Document Generator</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Your Resume is Ready! 📄',
  'STUDENT_RESUME_GENERATED',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- STUDENT_ATS_READY: ATS score ready
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Student - ATS Ready',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Your ATS Score is Ready! 📊</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .score-box { background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .score-box .score { font-size: 48px; font-weight: bold; margin: 0; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>📊 Your ATS Score is Ready!</h2><p>Hi {{name}},</p><p>We''ve analyzed your resume and calculated your ATS compatibility score.</p><div class="score-box"><p class="score">{{ats_score}}%</p><p style="margin: 8px 0 0 0; color: white; opacity: 0.9;">ATS Compatibility Score</p></div><p>This score indicates how well your resume will perform with Applicant Tracking Systems used by most companies.</p><center><a href="https://careerpanda.ai/ats-report" class="button">View Detailed Report</a></center></div><div class="footer"><p><strong>CareerPanda ATS Analyzer</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Your ATS Score is Ready! 📊',
  'STUDENT_ATS_READY',
  'STUDENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- ============================================================
-- AUTHOR NOTIFICATION TEMPLATES
-- ============================================================

-- AUTHOR_REQUEST_APPROVED: Author request approved
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Author - Request Approved',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Author Request Approved! 🎉</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .success-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="success-box"><h2 style="margin: 0; color: white;">🎉 Congratulations!</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">You''re now a CareerPanda author</p></div><p>Hi {{name}},</p><p>Great news! Your author request has been approved. You now have access to our content management system and can start creating valuable career content for our community.</p><p>Welcome to the CareerPanda author team!</p><center><a href="https://careerpanda.ai/author/dashboard" class="button">Start Writing</a></center></div><div class="footer"><p><strong>CareerPanda Content Team</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Author Request Approved! 🎉',
  'AUTHOR_REQUEST_APPROVED',
  'AUTHOR',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- AUTHOR_ARTICLE_APPROVED: Article approved and published
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Author - Article Approved',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Article Approved and Published! 🎉</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .success-box { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 24px; margin: 24px 0; border-radius: 8px; text-align: center; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><div class="success-box"><h2 style="margin: 0; color: white;">🎉 Article Published!</h2><p style="margin: 16px 0 0 0; color: white; opacity: 0.9;">{{article_title}}</p></div><p>Hi {{name}},</p><p>Congratulations! Your article "{{article_title}}" has been approved and is now live on CareerPanda.</p><p>Thank you for contributing valuable content to help our community advance their careers!</p><center><a href="https://careerpanda.ai/articles" class="button">View Published Article</a></center></div><div class="footer"><p><strong>CareerPanda Content Team</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Article Approved and Published! 🎉',
  'AUTHOR_ARTICLE_APPROVED',
  'AUTHOR',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- AUTHOR_ARTICLE_REJECTED: Article needs revision
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Author - Article Rejected',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Article Needs Revision</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .feedback-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; } .feedback-box p { margin: 8px 0; } .feedback-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>Article Needs Revision</h2><p>Hi {{name}},</p><p>Thank you for submitting "{{article_title}}". Our editorial team has reviewed your article and has some feedback for improvement.</p><div class="feedback-box"><p><strong>Feedback:</strong></p><p>{{feedback}}</p></div><p>Please make the suggested revisions and resubmit your article. We''re here to help you create the best content possible!</p><center><a href="https://careerpanda.ai/author/articles" class="button">View Feedback</a></center></div><div class="footer"><p><strong>CareerPanda Editorial Team</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Article Needs Revision',
  'AUTHOR_ARTICLE_REJECTED',
  'AUTHOR',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();
-- ============================================================
-- CONSULTANT NOTIFICATION TEMPLATES
-- ============================================================

-- CONSULTANT_NEW_BOOKING: New consultation booking
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Consultant - New Booking',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>New Consultation Booking</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .info-box { background: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; } .info-box p { margin: 8px 0; } .info-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>🗓️ New Consultation Booking</h2><p>Hi {{name}},</p><p>You have a new consultation booking!</p><div class="info-box"><p><strong>Student:</strong> {{student_name}}</p><p><strong>Date:</strong> {{consultation_date}}</p><p><strong>Time:</strong> {{consultation_time}}</p></div><p>Please prepare for the session and join on time. The student is looking forward to your guidance!</p><center><a href="https://careerpanda.ai/consultant/bookings" class="button">View Booking Details</a></center></div><div class="footer"><p><strong>CareerPanda Consultations</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'New Consultation Booking',
  'CONSULTANT_NEW_BOOKING',
  'CONSULTANT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- CONSULTANT_BOOKING_CANCELLED: Booking cancellation
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Consultant - Booking Cancelled',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Consultation Cancelled</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .warning-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; } .warning-box p { margin: 8px 0; } .warning-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>Consultation Cancelled</h2><p>Hi {{name}},</p><p>A consultation has been cancelled.</p><div class="warning-box"><p><strong>Student:</strong> {{student_name}}</p><p><strong>Original Date:</strong> {{consultation_date}}</p><p><strong>Status:</strong> Cancelled</p></div><p>This time slot is now available in your schedule for other bookings.</p><center><a href="https://careerpanda.ai/consultant/schedule" class="button">View Schedule</a></center></div><div class="footer"><p><strong>CareerPanda Consultations</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Consultation Cancelled',
  'CONSULTANT_BOOKING_CANCELLED',
  'CONSULTANT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- CONSULTANT_WITHDRAWAL_PROCESSED: Withdrawal processed
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Consultant - Withdrawal Processed',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Withdrawal Processed Successfully</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .success-box { background: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; } .success-box p { margin: 8px 0; } .success-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>✅ Withdrawal Processed</h2><p>Hi {{name}},</p><p>Your withdrawal request has been processed successfully.</p><div class="success-box"><p><strong>Withdrawal Amount:</strong> ${{withdrawal_amount}}</p><p><strong>Status:</strong> Processed</p><p><strong>Expected in Account:</strong> 3-5 business days</p></div><p>The funds will appear in your account within 3-5 business days. Thank you for being a valued CareerPanda consultant!</p><center><a href="https://careerpanda.ai/consultant/earnings" class="button">View Transaction Details</a></center></div><div class="footer"><p><strong>CareerPanda Consultant Payments</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'Withdrawal Processed Successfully',
  'CONSULTANT_WITHDRAWAL_PROCESSED',
  'CONSULTANT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();

-- ============================================================
-- AGENT NOTIFICATION TEMPLATES
-- ============================================================

-- AGENT_NEW_JOBSEEKER_ASSIGNED: New job seeker assigned
INSERT INTO md.templates (
  template_name,
  html_code,
  email_subject,
  custom_tag,
  template_role,
  template_type_id,
  status,
  created_on,
  updated_on
) VALUES (
  'Agent - New Job Seeker Assigned',
  '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>New Job Seeker Assigned</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; } .container { max-width: 600px; margin: 0 auto; padding: 20px; } .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; } .header h1 { margin: 0; font-size: 28px; font-weight: bold; } .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); } .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; } .content p { margin: 16px 0; font-size: 16px; } .info-box { background: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; } .info-box p { margin: 8px 0; } .info-box strong { color: #1f2937; } .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; } .button:hover { background: #4338CA; } .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; } .footer p { margin: 8px 0; } .footer a { color: #4F46E5; text-decoration: none; } .footer a:hover { text-decoration: underline; }</style></head><body><div class="container"><div class="header"><h1>🐼 CareerPanda</h1></div><div class="content"><h2>👤 New Job Seeker Assigned</h2><p>Hi {{name}},</p><p>A new job seeker has been assigned to you for career assistance.</p><div class="info-box"><p><strong>Job Seeker:</strong> {{jobseeker_name}}</p><p><strong>Email:</strong> {{jobseeker_email}}</p><p><strong>Status:</strong> Newly Assigned</p></div><p>Please reach out to them to begin the career assistance process and help them achieve their goals.</p><center><a href="https://careerpanda.ai/agent/clients" class="button">View Job Seeker Profile</a></center></div><div class="footer"><p><strong>CareerPanda Agent Portal</strong></p><p>© 2024 CareerPanda. All rights reserved.</p><p>CareerPanda, Inc. | 123 Career Street, San Francisco, CA 94105</p><p><a href="https://careerpanda.ai/privacy">Privacy Policy</a> | <a href="https://careerpanda.ai/terms">Terms of Service</a></p></div></div></body></html>',
  'New Job Seeker Assigned',
  'AGENT_NEW_JOBSEEKER_ASSIGNED',
  'AGENT',
  3,
  TRUE,
  NOW(),
  NOW()
) ON CONFLICT (custom_tag, template_role) 
DO UPDATE SET
  template_name = EXCLUDED.template_name,
  html_code = EXCLUDED.html_code,
  email_subject = EXCLUDED.email_subject,
  status = EXCLUDED.status,
  updated_on = NOW();