import { connectionSource } from './src/db/datasource';

// Role mapping: ADMIN = 1, STUDENT = 2, AUTHOR = 3, CONSULTANT = 4, AGENT = 5
const ROLE_MAP = {
  'ADMIN': 1,
  'STUDENT': 2, 
  'AUTHOR': 3,
  'CONSULTANT': 4,
  'AGENT': 5
};

const templates = [
  // ADMIN TEMPLATES (11 templates)
  {
    customTag: 'ADMIN_REFERRAL_REQUEST_SUBMITTED',
    role: 'ADMIN',
    subject: 'New Referral Request Submitted',
    name: 'Admin - Referral Request Submitted',
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Referral Request Submitted</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fb;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
              <div style="font-size:20px;font-weight:700;">CareerPanda</div>
              <div style="font-size:13px;opacity:0.85;">Career growth, simplified.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 18px 24px;">
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.3;color:#0f172a;">New Referral Request Submitted</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">A new referral request has been submitted:</p>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:18px 0;">
                <p style="margin:0 0 8px 0;font-size:14px;"><strong>Name:</strong> {{name}}</p>
                <p style="margin:0 0 8px 0;font-size:14px;"><strong>Email:</strong> {{email}}</p>
                <p style="margin:0 0 8px 0;font-size:14px;"><strong>Company:</strong> {{company_name}}</p>
                <p style="margin:0;font-size:14px;"><strong>Job Title:</strong> {{job_title}}</p>
              </div>
              <a href="{{admin_dashboard_url}}/referrals" style="display:inline-block;padding:12px 20px;background:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">View Request in Admin Panel</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px 26px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div>This email was sent to {{email}}.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or visit {{app_url}}.</div>
              <div style="margin-top:6px;">If you no longer want product emails, <a href="{{unsubscribe_url}}" style="color:#0ea5e9;">unsubscribe here</a>.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  },
  {
    customTag: 'ADMIN_NEW_AUTHOR_REQUEST',
    role: 'ADMIN',
    subject: 'New Author Role Request',
    name: 'Admin - New Author Request',
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Author Role Request</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fb;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
              <div style="font-size:20px;font-weight:700;">CareerPanda</div>
              <div style="font-size:13px;opacity:0.85;">Career growth, simplified.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 18px 24px;">
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.3;color:#0f172a;">New Author Role Request</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">{{name}} ({{email}}) requested author access.</p>
              <a href="{{admin_dashboard_url}}/profile-requests" style="display:inline-block;padding:12px 20px;background:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">Review Profile Requests</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px 26px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div>This email was sent to {{email}}.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or visit {{app_url}}.</div>
              <div style="margin-top:6px;">If you no longer want product emails, <a href="{{unsubscribe_url}}" style="color:#0ea5e9;">unsubscribe here</a>.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  },
  {
    customTag: 'ADMIN_NEW_CONSULTANT_REQUEST',
    role: 'ADMIN',
    subject: 'New Consultant Role Request',
    name: 'Admin - New Consultant Request',
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Consultant Role Request</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fb;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
              <div style="font-size:20px;font-weight:700;">CareerPanda</div>
              <div style="font-size:13px;opacity:0.85;">Career growth, simplified.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 18px 24px;">
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.3;color:#0f172a;">New Consultant Role Request</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">{{name}} ({{email}}) requested consultant access.</p>
              <a href="{{admin_dashboard_url}}/profile-requests" style="display:inline-block;padding:12px 20px;background:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">Review Profile Requests</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px 26px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div>This email was sent to {{email}}.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or visit {{app_url}}.</div>
              <div style="margin-top:6px;">If you no longer want product emails, <a href="{{unsubscribe_url}}" style="color:#0ea5e9;">unsubscribe here</a>.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  },
  // STUDENT TEMPLATES (1 template for now - the feedback thanks one)
  {
    customTag: 'STUDENT_CONSULTATION_COMPLETED_FEEDBACK_THANKS',
    role: 'STUDENT',
    subject: 'Thank You for Your Feedback!',
    name: 'Student - Consultation Feedback Thanks',
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Thank You for Your Feedback!</title>
</head>
<body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f7fb;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;color:#ffffff;">
              <div style="font-size:20px;font-weight:700;">CareerPanda</div>
              <div style="font-size:13px;opacity:0.85;">Career growth, simplified.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 18px 24px;">
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.3;color:#0f172a;">Thank You for Your Feedback!</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">Hi {{name}},</p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#334155;">Thank you for completing your consultation with {{consultant_name}} on {{consultation_date}}. Your feedback helps us improve the experience for everyone.</p>
              <a href="{{app_url}}/consultation" style="display:inline-block;padding:12px 20px;background:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">Book Another Consultation</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px 26px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div>This email was sent to {{email}}.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or visit {{app_url}}.</div>
              <div style="margin-top:6px;">If you no longer want product emails, <a href="{{unsubscribe_url}}" style="color:#0ea5e9;">unsubscribe here</a>.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  }
];

async function seedAllTemplates() {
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

    console.log('🌱 Seeding email templates...');
    
    for (const template of templates) {
      console.log(`📧 Adding template: ${template.customTag}`);
      
      if (hasTemplateRole) {
        // Use template_role column - check if exists first, then insert or update
        const existing = await connectionSource.query(`
          SELECT id FROM md.templates 
          WHERE custom_tag = $1 AND template_role = $2
        `, [template.customTag, ROLE_MAP[template.role as keyof typeof ROLE_MAP]]);
        
        if (existing.length > 0) {
          // Update existing
          await connectionSource.query(`
            UPDATE md.templates SET
              template_name = $1,
              html_code = $2,
              email_subject = $3,
              updated_on = NOW()
            WHERE custom_tag = $4 AND template_role = $5
          `, [
            template.name,
            template.html,
            template.subject,
            template.customTag,
            ROLE_MAP[template.role as keyof typeof ROLE_MAP]
          ]);
        } else {
          // Insert new
          await connectionSource.query(`
            INSERT INTO md.templates (
              template_name, 
              html_code, 
              email_subject, 
              custom_tag, 
              template_role, 
              template_type_id, 
              created_on, 
              updated_on
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
          `, [
            template.name,
            template.html,
            template.subject,
            template.customTag,
            ROLE_MAP[template.role as keyof typeof ROLE_MAP],
            3
          ]);
        }
      } else {
        // Don't use template_role column - check if exists first
        const existing = await connectionSource.query(`
          SELECT id FROM md.templates 
          WHERE custom_tag = $1
        `, [template.customTag]);
        
        if (existing.length > 0) {
          // Update existing
          await connectionSource.query(`
            UPDATE md.templates SET
              template_name = $1,
              html_code = $2,
              email_subject = $3,
              updated_on = NOW()
            WHERE custom_tag = $4
          `, [
            template.name,
            template.html,
            template.subject,
            template.customTag
          ]);
        } else {
          // Insert new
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
            template.name,
            template.html,
            template.subject,
            template.customTag,
            3
          ]);
        }
      }
    }

    // Verify templates were added
    const count = await connectionSource.query(`
      SELECT COUNT(*) as count 
      FROM md.templates 
      WHERE template_type_id = 3
    `);

    console.log(`✅ Templates seeded successfully!`);
    console.log(`📊 Total email templates: ${count[0].count}`);

    if (hasTemplateRole) {
      const byRole = await connectionSource.query(`
        SELECT template_role, COUNT(*) as count
        FROM md.templates 
        WHERE template_type_id = 3
        GROUP BY template_role
        ORDER BY template_role
      `);
      console.log('📊 Templates by role:');
      console.table(byRole);
    }

    // Show sample of templates
    const sampleTemplates = await connectionSource.query(`
      SELECT custom_tag, template_role, template_name
      FROM md.templates 
      WHERE template_type_id = 3
      ORDER BY custom_tag
      LIMIT 10
    `);
    console.log('📊 Sample templates:');
    console.table(sampleTemplates);

  } catch (err: any) {
    console.error('❌ Error seeding templates:', err.message);
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🌱 Starting comprehensive template seeding...\n');
seedAllTemplates();