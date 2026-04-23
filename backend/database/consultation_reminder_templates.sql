-- ============================================================
-- Consultation Reminder Email Templates Migration
-- ============================================================
-- Purpose: Add email templates for consultation reminders,
--          plan expiry notifications, and daily summary emails.
--
-- Idempotency: This script is safe to run multiple times.
--   Uses ON CONFLICT (custom_tag, template_role) DO UPDATE
--   to update template content on re-run while preserving template IDs.
--
-- Templates included:
--   - Student consultation reminders (24h, 4h, 1h, 30m, 15m)
--   - Consultant consultation reminders (24h, 4h, 1h, 30m, 15m)
--   - Student consultation started
--   - Consultant consultation started
--   - Consultant student resources submitted
--   - Consultant daily summary
--   - Student plan expiry reminders (7d, 3d, 1d)
-- ============================================================

-- ============================================================
-- STUDENT CONSULTATION REMINDER TEMPLATES
-- ============================================================

-- STUDENT_CONSULTATION_REMINDER_24H: 24 hours before consultation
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
  'Student - Consultation Reminder 24 Hours',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 24 Hours</title>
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
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⏰ Your Consultation is in 24 Hours</h2>
      <p>Hi {{name}},</p>
      <p>This is a friendly reminder that your consultation is scheduled for tomorrow.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Date:</strong> {{scheduled_date}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
        <p><strong>Duration:</strong> {{duration_min}} minutes</p>
      </div>
      
      <p>Please make sure you have prepared any questions or materials you would like to discuss.</p>
      
      <center>
        <a href="{{meeting_link}}" class="button">Join Meeting</a>
      </center>
      
      <p style="font-size: 14px; color: #6b7280;">The meeting link will be active at the scheduled time.</p>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p><a href="https://careerpanda.io/privacy">Privacy Policy</a> | <a href="https://careerpanda.io/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  'Reminder: Your consultation is in 24 hours',
  'STUDENT_CONSULTATION_REMINDER_24H',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_CONSULTATION_REMINDER_4H: 4 hours before consultation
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
  'Student - Consultation Reminder 4 Hours',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 4 Hours</title>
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
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⏰ Your Consultation is in 4 Hours</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation is coming up in just 4 hours!</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Date:</strong> {{scheduled_date}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
        <p><strong>Duration:</strong> {{duration_min}} minutes</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">Join Meeting</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  'Reminder: Your consultation is in 4 hours',
  'STUDENT_CONSULTATION_REMINDER_4H',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_CONSULTATION_REMINDER_1H: 1 hour before consultation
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
  'Student - Consultation Reminder 1 Hour',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 1 Hour</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⚡ Your Consultation Starts in 1 Hour!</h2>
      <p>Hi {{name}},</p>
      <p>Get ready! Your consultation begins in just 1 hour.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
        <p><strong>Duration:</strong> {{duration_min}} minutes</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">Join Meeting</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '⚡ Your consultation starts in 1 hour!',
  'STUDENT_CONSULTATION_REMINDER_1H',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_CONSULTATION_REMINDER_30M: 30 minutes before consultation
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
  'Student - Consultation Reminder 30 Minutes',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 30 Minutes</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f59e0b; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #f59e0b; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #f59e0b; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 18px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🔔 30 Minutes Until Your Consultation!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{consultant_name}}</strong> starts in 30 minutes!</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">🚀 Join Meeting Now</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🔔 30 minutes until your consultation!',
  'STUDENT_CONSULTATION_REMINDER_30M',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_CONSULTATION_REMINDER_15M: 15 minutes before consultation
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
  'Student - Consultation Reminder 15 Minutes',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 15 Minutes</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #ef4444; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #ef4444; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #ef4444; color: white !important; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 20px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🚨 15 Minutes - Join Now!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation is about to start! Please join the meeting now.</p>
      
      <div class="info-box">
        <p><strong>Consultant:</strong> {{consultant_name}}</p>
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">🎯 JOIN NOW</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🚨 15 minutes - Join your consultation now!',
  'STUDENT_CONSULTATION_REMINDER_15M',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_CONSULTATION_STARTED: Consultation has started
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
  'Student - Consultation Started',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Started</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #10b981; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #10b981; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .button { background: #10b981; color: white !important; padding: 18px 36px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 22px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🎉 Your Consultation is Starting!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{consultant_name}}</strong> is starting now!</p>
      <p>Click the button below to join the meeting immediately.</p>
      
      <center>
        <a href="{{meeting_link}}" class="button">🚀 JOIN MEETING</a>
      </center>
      
      <p style="font-size: 14px; color: #6b7280;">Service: {{service_name}} | Duration: {{duration_min}} minutes</p>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🎉 Your consultation is starting now - Join!',
  'STUDENT_CONSULTATION_STARTED',
  md.resolve_template_role_id('STUDENT'),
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
-- CONSULTANT CONSULTATION REMINDER TEMPLATES
-- ============================================================

-- CONSULTANT_CONSULTATION_REMINDER_24H: 24 hours before consultation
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
  'Consultant - Consultation Reminder 24 Hours',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 24 Hours</title>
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
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⏰ Upcoming Consultation in 24 Hours</h2>
      <p>Hi {{name}},</p>
      <p>You have a consultation scheduled for tomorrow.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Student:</strong> {{student_name}}</p>
        <p><strong>Date:</strong> {{scheduled_date}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
        <p><strong>Duration:</strong> {{duration_min}} minutes</p>
        <p><strong>Student Notes:</strong> {{notes_from_user}}</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">View Meeting Details</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  'Reminder: Consultation with {{student_name}} in 24 hours',
  'CONSULTANT_CONSULTATION_REMINDER_24H',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_CONSULTATION_REMINDER_4H: 4 hours before consultation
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
  'Consultant - Consultation Reminder 4 Hours',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 4 Hours</title>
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
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⏰ Consultation in 4 Hours</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{student_name}}</strong> is in 4 hours.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
        <p><strong>Duration:</strong> {{duration_min}} minutes</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">View Meeting</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  'Reminder: Consultation with {{student_name}} in 4 hours',
  'CONSULTANT_CONSULTATION_REMINDER_4H',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_CONSULTATION_REMINDER_1H: 1 hour before consultation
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
  'Consultant - Consultation Reminder 1 Hour',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 1 Hour</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⚡ Consultation Starts in 1 Hour!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{student_name}}</strong> begins in 1 hour.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Time:</strong> {{scheduled_time}} ({{time_zone}})</p>
      </div>
      
      <center>
        <a href="{{meeting_link}}" class="button">Join Meeting</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '⚡ Consultation with {{student_name}} in 1 hour!',
  'CONSULTANT_CONSULTATION_REMINDER_1H',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_CONSULTATION_REMINDER_30M: 30 minutes before consultation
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
  'Consultant - Consultation Reminder 30 Minutes',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 30 Minutes</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f59e0b; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #f59e0b; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .button { background: #f59e0b; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 18px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🔔 30 Minutes Until Consultation!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{student_name}}</strong> starts in 30 minutes!</p>
      <p><strong>Service:</strong> {{service_name}}</p>
      
      <center>
        <a href="{{meeting_link}}" class="button">🚀 Join Meeting</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🔔 30 minutes until consultation with {{student_name}}!',
  'CONSULTANT_CONSULTATION_REMINDER_30M',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_CONSULTATION_REMINDER_15M: 15 minutes before consultation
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
  'Consultant - Consultation Reminder 15 Minutes',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Reminder - 15 Minutes</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #ef4444; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #ef4444; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .button { background: #ef4444; color: white !important; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 20px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🚨 15 Minutes - Join Now!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{student_name}}</strong> is about to start!</p>
      
      <center>
        <a href="{{meeting_link}}" class="button">🎯 JOIN NOW</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🚨 15 minutes - Join consultation with {{student_name}} now!',
  'CONSULTANT_CONSULTATION_REMINDER_15M',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_CONSULTATION_STARTED: Consultation has started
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
  'Consultant - Consultation Started',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Consultation Started</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #10b981; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #10b981; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .button { background: #10b981; color: white !important; padding: 18px 36px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 22px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🎉 Consultation Starting Now!</h2>
      <p>Hi {{name}},</p>
      <p>Your consultation with <strong>{{student_name}}</strong> is starting now!</p>
      
      <center>
        <a href="{{meeting_link}}" class="button">🚀 JOIN MEETING</a>
      </center>
      
      <p style="font-size: 14px; color: #6b7280;">Service: {{service_name}} | Duration: {{duration_min}} minutes</p>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🎉 Consultation with {{student_name}} is starting - Join now!',
  'CONSULTANT_CONSULTATION_STARTED',
  md.resolve_template_role_id('CONSULTANT'),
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


-- CONSULTANT_STUDENT_RESOURCES_SUBMITTED: Student submitted resources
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
  'Consultant - Student Resources Submitted',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Student Resources Submitted</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #ecfdf5; border-left: 4px solid #10b981; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>📄 Student Submitted Resources</h2>
      <p>Hi {{name}},</p>
      <p><strong>{{student_name}}</strong> has submitted {{resource_type}} for your upcoming consultation.</p>
      
      <div class="info-box">
        <p><strong>Service:</strong> {{service_name}}</p>
        <p><strong>Scheduled:</strong> {{scheduled_date}} at {{scheduled_time}} ({{time_zone}})</p>
      </div>
      
      <p>You can review the submitted materials before the consultation.</p>
      
      <center>
        <a href="https://careerpanda.io/consultant/consultations" class="button">View Resources</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '📄 {{student_name}} submitted {{resource_type}} for your consultation',
  'CONSULTANT_STUDENT_RESOURCES_SUBMITTED',
  md.resolve_template_role_id('CONSULTANT'),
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

-- CONSULTANT_DAILY_SUMMARY: Daily consultation summary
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
  'Consultant - Daily Summary',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Daily Consultation Summary</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .summary-box { background: #f0f9ff; border: 2px solid #0ea5e9; padding: 20px; margin: 24px 0; border-radius: 8px; text-align: center; }
    .summary-box .count { font-size: 48px; font-weight: bold; color: #0ea5e9; }
    .consultation-item { background: #f9fafb; border-left: 4px solid #4F46E5; padding: 16px; margin: 16px 0; border-radius: 4px; }
    .consultation-item p { margin: 4px 0; }
    .consultation-item strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>☀️ Good Morning, {{consultant_name}}!</h2>
      <p>Here is your consultation schedule for today ({{target_date}}):</p>
      
      <div class="summary-box">
        <div class="count">{{consultations_count}}</div>
        <p>Consultation{{consultations_count > 1 ? "s" : ""}} Today</p>
      </div>
      
      <p><strong>Your Schedule:</strong></p>
      
      {{#each consultations_list}}
      <div class="consultation-item">
        <p><strong>{{scheduledTime}}</strong> - {{studentName}}</p>
        <p>{{serviceName}} ({{durationMin}} min)</p>
      </div>
      {{/each}}
      
      <center>
        <a href="https://careerpanda.io/consultant/dashboard" class="button">View Dashboard</a>
      </center>
      
      <p style="font-size: 14px; color: #6b7280;">All times shown in {{time_zone}}</p>
    </div>
    <div class="footer">
      <p><strong>CareerPanda Consultant Portal</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '☀️ Your consultations for today ({{target_date}})',
  'CONSULTANT_DAILY_SUMMARY',
  md.resolve_template_role_id('CONSULTANT'),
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
-- STUDENT PLAN EXPIRY REMINDER TEMPLATES
-- ============================================================

-- STUDENT_PLAN_EXPIRY_7D: 7 days before plan expiry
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
  'Student - Plan Expiry 7 Days',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Plan Expiry Reminder</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #4F46E5; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #4F46E5; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⏰ Your Plan Expires in 7 Days</h2>
      <p>Hi {{user_name}},</p>
      <p>This is a friendly reminder that your <strong>{{plan_name}}</strong> subscription will expire in 7 days.</p>
      
      <div class="info-box">
        <p><strong>Plan:</strong> {{plan_name}}</p>
        <p><strong>Expiry Date:</strong> {{expiry_date}}</p>
        <p><strong>Days Remaining:</strong> 7 days</p>
      </div>
      
      <p>Renew now to continue enjoying all the features and benefits of your plan without interruption.</p>
      
      <center>
        <a href="{{renewal_link}}" class="button">Renew Now</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
      <p><a href="https://careerpanda.io/privacy">Privacy Policy</a> | <a href="https://careerpanda.io/terms">Terms of Service</a></p>
    </div>
  </div>
</body>
</html>',
  '⏰ Your {{plan_name}} plan expires in 7 days',
  'STUDENT_PLAN_EXPIRY_7D',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_PLAN_EXPIRY_3D: 3 days before plan expiry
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
  'Student - Plan Expiry 3 Days',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Plan Expiry Reminder - 3 Days</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f59e0b; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #f59e0b; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #f59e0b; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>⚠️ Only 3 Days Left!</h2>
      <p>Hi {{user_name}},</p>
      <p>Your <strong>{{plan_name}}</strong> subscription expires in just 3 days!</p>
      
      <div class="info-box">
        <p><strong>Plan:</strong> {{plan_name}}</p>
        <p><strong>Expiry Date:</strong> {{expiry_date}}</p>
        <p><strong>Days Remaining:</strong> 3 days</p>
      </div>
      
      <p>Don''t lose access to your career tools. Renew today!</p>
      
      <center>
        <a href="{{renewal_link}}" class="button">Renew Now</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '⚠️ Only 3 days left on your {{plan_name}} plan!',
  'STUDENT_PLAN_EXPIRY_3D',
  md.resolve_template_role_id('STUDENT'),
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

-- STUDENT_PLAN_EXPIRY_1D: 1 day before plan expiry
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
  'Student - Plan Expiry 1 Day',
  '<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Plan Expiry - Final Reminder</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f3f4f6; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #ef4444; color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; font-weight: bold; }
    .content { background: #ffffff; padding: 40px 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .content h2 { color: #ef4444; margin-top: 0; font-size: 22px; }
    .content p { margin: 16px 0; font-size: 16px; }
    .info-box { background: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 24px 0; border-radius: 4px; }
    .info-box p { margin: 8px 0; }
    .info-box strong { color: #1f2937; }
    .button { background: #ef4444; color: white !important; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; margin: 24px 0; font-size: 18px; }
    .footer { background: #f3f4f6; padding: 24px 20px; text-align: center; font-size: 13px; color: #6b7280; margin-top: 20px; border-radius: 8px; }
    .footer p { margin: 8px 0; }
    .footer a { color: #4F46E5; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🐼 CareerPanda</h1>
    </div>
    <div class="content">
      <h2>🚨 Final Reminder - Expires Tomorrow!</h2>
      <p>Hi {{user_name}},</p>
      <p>Your <strong>{{plan_name}}</strong> subscription expires <strong>TOMORROW</strong>!</p>
      
      <div class="info-box">
        <p><strong>Plan:</strong> {{plan_name}}</p>
        <p><strong>Expiry Date:</strong> {{expiry_date}}</p>
        <p><strong>Time Remaining:</strong> Less than 24 hours</p>
      </div>
      
      <p>This is your last chance to renew before losing access to all premium features.</p>
      
      <center>
        <a href="{{renewal_link}}" class="button">🚀 RENEW NOW</a>
      </center>
    </div>
    <div class="footer">
      <p><strong>CareerPanda</strong></p>
      <p>© 2024 CareerPanda. All rights reserved.</p>
    </div>
  </div>
</body>
</html>',
  '🚨 FINAL REMINDER: Your {{plan_name}} plan expires tomorrow!',
  'STUDENT_PLAN_EXPIRY_1D',
  md.resolve_template_role_id('STUDENT'),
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
-- END OF CONSULTATION REMINDER TEMPLATES MIGRATION
-- ============================================================
