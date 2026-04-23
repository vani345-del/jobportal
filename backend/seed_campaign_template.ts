/**
 * Campaign Email Template Seeder
 *
 * Seeds the CAMPAIGN email template into the database.
 * This template is used for all bulk email campaigns and includes:
 * - CareerPanda branding (header and footer)
 * - Dynamic subject and body content placeholders
 * - Unsubscribe link for CAN-SPAM compliance
 * - Physical mailing address in footer for CAN-SPAM compliance
 *
 * @requirements 15.1, 15.2, 15.3, 15.4, 15.5
 */

import { connectionSource } from './src/db/datasource';

// Role ID for CAMPAIGN (we'll create a new role or use a numeric ID)
// Based on existing pattern: ADMIN=1, STUDENT=2, AUTHOR=3, CONSULTANT=4, AGENT=5
// We'll use 6 for CAMPAIGN or store as string 'CAMPAIGN'
const CAMPAIGN_ROLE = 'CAMPAIGN';

/**
 * Campaign email template HTML
 *
 * Supports the following placeholders:
 * - {{subject}} - Email subject line (also used in template)
 * - {{body}} - Main email body content (HTML)
 * - {{name}} - Recipient's full name
 * - {{first_name}} - Recipient's first name
 * - {{last_name}} - Recipient's last name
 * - {{email}} - Recipient's email address
 * - {{unsubscribe_link}} - Unsubscribe URL for CAN-SPAM compliance
 * - {{app_url}} - Application base URL
 * - {{company_address}} - Physical mailing address for CAN-SPAM
 */
const CAMPAIGN_TEMPLATE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>{{subject}}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    /* Reset styles */
    body, table, td, p, a, li, blockquote {
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
    }
    table, td {
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    img {
      -ms-interpolation-mode: bicubic;
      border: 0;
      height: auto;
      line-height: 100%;
      outline: none;
      text-decoration: none;
    }
    /* Responsive styles */
    @media only screen and (max-width: 600px) {
      .email-container {
        width: 100% !important;
        max-width: 100% !important;
      }
      .content-padding {
        padding-left: 16px !important;
        padding-right: 16px !important;
      }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b;-webkit-font-smoothing:antialiased;">
  <!-- Preview text (hidden) -->
  <div style="display:none;font-size:1px;color:#f5f7fb;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    {{subject}}
  </div>

  <!-- Email wrapper -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f5f7fb;padding:24px 0;">
    <tr>
      <td align="center" style="padding:0 12px;">
        <!-- Email container -->
        <table role="presentation" class="email-container" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">

          <!-- Header with branding -->
          <tr>
            <td style="background-color:#0f172a;padding:24px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">CareerPanda</div>
                    <div style="font-size:13px;color:#94a3b8;margin-top:4px;">Career growth, simplified.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main content area -->
          <tr>
            <td class="content-padding" style="padding:32px 28px 24px 28px;">
              <!-- Dynamic body content -->
              <div style="font-size:15px;line-height:1.7;color:#334155;">
                {{body}}
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="content-padding" style="padding:20px 28px 28px 28px;border-top:1px solid #e2e8f0;">
              <!-- Social links / CTA section -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding-bottom:16px;">
                    <a href="{{app_url}}" style="display:inline-block;padding:12px 24px;background-color:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">Visit CareerPanda</a>
                  </td>
                </tr>
              </table>

              <!-- Footer text -->
              <div style="font-size:12px;line-height:1.6;color:#64748b;">
                <p style="margin:0 0 8px 0;">This email was sent to <a href="mailto:{{email}}" style="color:#0ea5e9;text-decoration:none;">{{email}}</a></p>
                <p style="margin:0 0 8px 0;">Need help? Reply to this email or visit <a href="{{app_url}}" style="color:#0ea5e9;text-decoration:none;">{{app_url}}</a></p>
              </div>

              <!-- CAN-SPAM compliance section -->
              <div style="margin-top:16px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:11px;line-height:1.6;color:#94a3b8;">
                <!-- Unsubscribe link (CAN-SPAM requirement) -->
                <p style="margin:0 0 8px 0;">
                  If you no longer wish to receive marketing emails from us, you can 
                  <a href="{{unsubscribe_link}}" style="color:#0ea5e9;text-decoration:underline;">unsubscribe here</a>.
                </p>

                <!-- Physical mailing address (CAN-SPAM requirement) -->
                <p style="margin:0;">
                  {{company_address}}
                </p>
              </div>

              <!-- Copyright -->
              <div style="margin-top:16px;font-size:11px;color:#94a3b8;">
                &copy; {{current_year}} CareerPanda. All rights reserved.
              </div>
            </td>
          </tr>

        </table>
        <!-- End email container -->
      </td>
    </tr>
  </table>
  <!-- End email wrapper -->
</body>
</html>`;

/**
 * Campaign template metadata
 */
const CAMPAIGN_TEMPLATE = {
  customTag: 'CAMPAIGN_EMAIL',
  role: CAMPAIGN_ROLE,
  subject: '{{subject}}',
  name: 'Campaign - Bulk Email Template',
  html: CAMPAIGN_TEMPLATE_HTML,
};

async function seedCampaignTemplate() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!');

    // Check if template_role column exists
    const columns = await connectionSource.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'md' AND table_name = 'templates'
      AND column_name = 'template_role'
    `);

    const hasTemplateRole = columns.length > 0;
    console.log(`📋 Template role column exists: ${hasTemplateRole}`);

    console.log('🌱 Seeding campaign email template...');
    console.log(`📧 Adding template: ${CAMPAIGN_TEMPLATE.customTag}`);

    if (hasTemplateRole) {
      // Check if template already exists
      const existing = await connectionSource.query(`
        SELECT id FROM md.templates 
        WHERE custom_tag = $1 AND (template_role = $2 OR UPPER(template_role::text) = $2)
      `, [CAMPAIGN_TEMPLATE.customTag, CAMPAIGN_TEMPLATE.role]);

      if (existing.length > 0) {
        // Update existing template
        console.log('📝 Updating existing campaign template...');
        await connectionSource.query(`
          UPDATE md.templates SET
            template_name = $1,
            html_code = $2,
            email_subject = $3,
            updated_on = NOW()
          WHERE custom_tag = $4 AND (template_role = $5 OR UPPER(template_role::text) = $5)
        `, [
          CAMPAIGN_TEMPLATE.name,
          CAMPAIGN_TEMPLATE.html,
          CAMPAIGN_TEMPLATE.subject,
          CAMPAIGN_TEMPLATE.customTag,
          CAMPAIGN_TEMPLATE.role,
        ]);
      } else {
        // Insert new template
        console.log('➕ Inserting new campaign template...');
        await connectionSource.query(`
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
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        `, [
          CAMPAIGN_TEMPLATE.name,
          CAMPAIGN_TEMPLATE.html,
          CAMPAIGN_TEMPLATE.subject,
          CAMPAIGN_TEMPLATE.customTag,
          CAMPAIGN_TEMPLATE.role,
          3, // template_type_id for email templates
          true, // status = active
        ]);
      }
    } else {
      // No template_role column - use custom_tag only
      const existing = await connectionSource.query(`
        SELECT id FROM md.templates 
        WHERE custom_tag = $1
      `, [CAMPAIGN_TEMPLATE.customTag]);

      if (existing.length > 0) {
        // Update existing template
        console.log('📝 Updating existing campaign template...');
        await connectionSource.query(`
          UPDATE md.templates SET
            template_name = $1,
            html_code = $2,
            email_subject = $3,
            updated_on = NOW()
          WHERE custom_tag = $4
        `, [
          CAMPAIGN_TEMPLATE.name,
          CAMPAIGN_TEMPLATE.html,
          CAMPAIGN_TEMPLATE.subject,
          CAMPAIGN_TEMPLATE.customTag,
        ]);
      } else {
        // Insert new template
        console.log('➕ Inserting new campaign template...');
        await connectionSource.query(`
          INSERT INTO md.templates (
            template_name, 
            html_code, 
            email_subject, 
            custom_tag, 
            template_type_id, 
            created_on, 
            updated_on
          ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        `, [
          CAMPAIGN_TEMPLATE.name,
          CAMPAIGN_TEMPLATE.html,
          CAMPAIGN_TEMPLATE.subject,
          CAMPAIGN_TEMPLATE.customTag,
          3, // template_type_id for email templates
        ]);
      }
    }

    // Verify template was added
    const verifyResult = await connectionSource.query(`
      SELECT id, custom_tag, template_name, template_role
      FROM md.templates 
      WHERE custom_tag = $1
      LIMIT 1
    `, [CAMPAIGN_TEMPLATE.customTag]);

    if (verifyResult.length > 0) {
      console.log('✅ Campaign template seeded successfully!');
      console.log('📊 Template details:');
      console.table(verifyResult);
    } else {
      console.error('❌ Failed to verify campaign template was created');
    }

    // Also add the company address config key if it doesn't exist
    console.log('🔧 Ensuring company address config key exists...');
    await connectionSource.query(`
      INSERT INTO md.config_keys (key, value, description)
      VALUES (
        'CAMPAIGN_COMPANY_ADDRESS',
        'CareerPanda Inc., 123 Career Street, San Francisco, CA 94102, USA',
        'Physical mailing address for CAN-SPAM compliance in campaign emails'
      )
      ON CONFLICT (key) DO NOTHING
    `);

    // Add unsubscribe URL config key if it doesn't exist
    await connectionSource.query(`
      INSERT INTO md.config_keys (key, value, description)
      VALUES (
        'CAMPAIGN_UNSUBSCRIBE_URL',
        'https://careerpanda.ai/unsubscribe',
        'Base URL for email unsubscribe functionality'
      )
      ON CONFLICT (key) DO NOTHING
    `);

    console.log('✅ Config keys verified!');

  } catch (err: any) {
    console.error('❌ Error seeding campaign template:', err.message);
    console.error(err.stack);
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🌱 Starting campaign template seeding...\n');
seedCampaignTemplate();
