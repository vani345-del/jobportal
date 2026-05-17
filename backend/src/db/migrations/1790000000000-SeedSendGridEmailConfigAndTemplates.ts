import { MigrationInterface, QueryRunner } from 'typeorm';

type TemplateSeed = {
  customTag: string;
  role: 'ADMIN' | 'STUDENT' | 'AUTHOR' | 'CONSULTANT' | 'AGENT';
  subject: string;
  heading: string;
  intro: string;
  ctaLabel?: string;
  ctaUrl?: string;
};

export class SeedSendGridEmailConfigAndTemplates1790000000000 implements MigrationInterface {
  name = 'SeedSendGridEmailConfigAndTemplates1790000000000';

  private readonly configRows: Array<{
    key: string;
    value: string | null;
    description: string;
  }> = [
    {
      key: 'SENDGRID_API_KEY',
      value: '',
      description: 'SendGrid API key with Mail Send permission',
    },
    {
      key: 'SENDGRID_SENDER_EMAIL',
      value: 'hello@careerpanda.ai',
      description: 'Verified sender email used for transactional notifications',
    },
    {
      key: 'SENDGRID_WEBHOOK_SIGNING_KEY',
      value: '',
      description:
        'SendGrid Event Webhook public signing key for request validation',
    },
    {
      key: 'EMAIL_TEMPLATE_TYPE_ID',
      value: '3',
      description:
        'Template type id used for transactional email templates in md.templates',
    },
    {
      key: 'EMAIL_QUEUE_ENABLED',
      value: 'true',
      description: 'Enable asynchronous email queue processing',
    },
    {
      key: 'EMAIL_EVENTS_GLOBAL_ENABLED',
      value: 'true',
      description:
        'Global feature flag to enable or disable all email notifications',
    },
    {
      key: 'EMAIL_TEMPLATE_CACHE_TTL_SECONDS',
      value: '300',
      description: 'Template cache TTL in seconds',
    },
    {
      key: 'EMAIL_FEATURE_REFERRALS_ENABLED',
      value: 'true',
      description: 'Feature flag for referral email notifications',
    },
    {
      key: 'EMAIL_FEATURE_USERS_ENABLED',
      value: 'true',
      description: 'Feature flag for user registration email notifications',
    },
    {
      key: 'EMAIL_FEATURE_PROFILE_REQUESTS_ENABLED',
      value: 'true',
      description: 'Feature flag for profile request email notifications',
    },
    {
      key: 'EMAIL_FEATURE_RESOURCES_ENABLED',
      value: 'true',
      description: 'Feature flag for article and resource email notifications',
    },
    {
      key: 'EMAIL_FEATURE_SUBSCRIPTIONS_ENABLED',
      value: 'true',
      description:
        'Feature flag for subscription and billing email notifications',
    },
    {
      key: 'EMAIL_FEATURE_JOB_MATCH_ENABLED',
      value: 'true',
      description: 'Feature flag for job match email notifications',
    },
    {
      key: 'EMAIL_FEATURE_RESUME_TOOLS_ENABLED',
      value: 'true',
      description:
        'Feature flag for resume, ATS, and cover letter email notifications',
    },
    {
      key: 'EMAIL_FEATURE_SELF_MARKETING_ENABLED',
      value: 'true',
      description: 'Feature flag for self-marketing agent assignment emails',
    },
    {
      key: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      value: 'true',
      description:
        'Feature flag for consultation, refund, and withdrawal email notifications',
    },
  ];

  private readonly templates: TemplateSeed[] = [
    {
      customTag: 'ADMIN_REFERRAL_REQUEST_SUBMITTED',
      role: 'ADMIN',
      subject: 'New referral request submitted',
      heading: 'A new referral request is waiting for review',
      intro:
        'Candidate: {{candidate_name}}. Requested role: {{requested_role}}. Sender: {{sender_email}}.',
      ctaLabel: 'Review Referral Requests',
      ctaUrl: '{{admin_dashboard_url}}/referrals',
    },
    {
      customTag: 'ADMIN_NEW_AUTHOR_REQUEST',
      role: 'ADMIN',
      subject: 'New author profile request',
      heading: 'An author profile request was submitted',
      intro:
        '{{applicant_name}} ({{applicant_email}}) requested author access.',
      ctaLabel: 'Review Profile Requests',
      ctaUrl: '{{admin_dashboard_url}}/profile-requests',
    },
    {
      customTag: 'ADMIN_NEW_CONSULTANT_REQUEST',
      role: 'ADMIN',
      subject: 'New consultant profile request',
      heading: 'A consultant profile request was submitted',
      intro:
        '{{applicant_name}} ({{applicant_email}}) requested consultant access.',
      ctaLabel: 'Review Profile Requests',
      ctaUrl: '{{admin_dashboard_url}}/profile-requests',
    },
    {
      customTag: 'ADMIN_ARTICLE_SUBMITTED',
      role: 'ADMIN',
      subject: 'Article submitted for moderation',
      heading: 'A new article needs moderation',
      intro: 'Article title: {{article_title}}.',
      ctaLabel: 'Open Review Queue',
      ctaUrl: '{{admin_dashboard_url}}/resources/review',
    },
    {
      customTag: 'ADMIN_NEW_USER_REGISTERED',
      role: 'ADMIN',
      subject: 'New user registration',
      heading: 'A new user joined CareerPanda',
      intro: 'User email: {{new_user_email}}. Plan: {{plan_name}}.',
      ctaLabel: 'Open Admin Dashboard',
      ctaUrl: '{{admin_dashboard_url}}',
    },
    {
      customTag: 'ADMIN_PLAN_PURCHASED',
      role: 'ADMIN',
      subject: 'Plan purchase completed',
      heading: 'A user completed a subscription purchase',
      intro:
        'Plan: {{plan_name}}. Amount: {{amount}} {{currency}}. User id: {{purchaser_user_id}}.',
      ctaLabel: 'Open Billing',
      ctaUrl: '{{admin_dashboard_url}}/billing',
    },
    {
      customTag: 'ADMIN_REFUND_REQUEST_RECEIVED',
      role: 'ADMIN',
      subject: 'Refund request received',
      heading: 'A consultation refund request requires review',
      intro: 'Consultation id: {{consultation_id}}. Reason: {{refund_reason}}.',
      ctaLabel: 'Review Refund Requests',
      ctaUrl: '{{admin_dashboard_url}}/consultation/refunds',
    },
    {
      customTag: 'ADMIN_REFUND_PROCESSED',
      role: 'ADMIN',
      subject: 'Refund processed successfully',
      heading: 'A consultation refund was processed',
      intro:
        'Consultation id: {{consultation_id}}. Amount: {{refund_amount}} {{currency}}.',
      ctaLabel: 'View Refund History',
      ctaUrl: '{{admin_dashboard_url}}/consultation/refunds',
    },
    {
      customTag: 'ADMIN_WITHDRAWAL_REQUESTED',
      role: 'ADMIN',
      subject: 'Withdrawal request submitted',
      heading: 'A withdrawal request needs approval',
      intro: 'Withdrawal amount: {{withdrawal_amount}} {{currency}}.',
      ctaLabel: 'Review Withdrawals',
      ctaUrl: '{{admin_dashboard_url}}/consultation/withdrawals',
    },
    {
      customTag: 'ADMIN_WITHDRAWAL_PROCESSED',
      role: 'ADMIN',
      subject: 'Withdrawal processed',
      heading: 'A withdrawal payout was processed',
      intro:
        'Consultant user id: {{consultant_user_id}}. Amount: {{withdrawal_amount}} {{currency}}.',
      ctaLabel: 'Open Withdrawal Ledger',
      ctaUrl: '{{admin_dashboard_url}}/consultation/withdrawals',
    },
    {
      customTag: 'ADMIN_NEW_CONSULTATION_BOOKED',
      role: 'ADMIN',
      subject: 'New consultation booked',
      heading: 'A consultation booking was confirmed',
      intro:
        'Consultation id: {{consultation_id}}. Amount: {{paid_amount}} {{currency}}.',
      ctaLabel: 'View Consultation Bookings',
      ctaUrl: '{{admin_dashboard_url}}/consultation/sessions',
    },
    {
      customTag: 'STUDENT_WELCOME',
      role: 'STUDENT',
      subject: 'Welcome to CareerPanda',
      heading: 'Welcome to CareerPanda, {{first_name}}',
      intro:
        'Your account is ready. Start building your career toolkit and track your opportunities in one place.',
      ctaLabel: 'Open Dashboard',
      ctaUrl: '{{app_url}}/dashboard',
    },
    {
      customTag: 'STUDENT_REFERRAL_REQUEST_RECEIVED',
      role: 'STUDENT',
      subject: 'Referral request received',
      heading: 'Your referral request has been submitted',
      intro:
        'We received your referral request for {{requested_role}} and our team will review it shortly.',
      ctaLabel: 'Track Referral Request',
      ctaUrl: '{{app_url}}/referrals',
    },
    {
      customTag: 'STUDENT_NEW_REFERRAL_ADDED',
      role: 'STUDENT',
      subject: 'A new referral was added to your network',
      heading: 'Someone used your referral code',
      intro:
        'A new user joined using your referral code. Referred email: {{referred_user_email}}.',
      ctaLabel: 'View Referral Analytics',
      ctaUrl: '{{app_url}}/referrals',
    },
    {
      customTag: 'STUDENT_CONSULTATION_BOOKED',
      role: 'STUDENT',
      subject: 'Consultation booked successfully',
      heading: 'Your consultation is confirmed',
      intro:
        'Date: {{consultation_date}}. Time: {{consultation_time}}. Consultant: {{consultant_name}}.',
      ctaLabel: 'Open Consultation Dashboard',
      ctaUrl: '{{app_url}}/consultation',
    },
    {
      customTag: 'STUDENT_CONSULTATION_PAYMENT_DETAILS',
      role: 'STUDENT',
      subject: 'Consultation payment details',
      heading: 'Your payment has been processed',
      intro:
        'Amount paid: {{paid_amount}} {{currency}}. Invoice: {{invoice_url}}.',
      ctaLabel: 'View Invoice',
      ctaUrl: '{{invoice_url}}',
    },
    {
      customTag: 'STUDENT_CONSULTATION_CANCELLED',
      role: 'STUDENT',
      subject: 'Consultation cancelled',
      heading: 'Your consultation was cancelled',
      intro: 'Reason: {{cancellation_reason}}.',
      ctaLabel: 'Manage Sessions',
      ctaUrl: '{{app_url}}/consultation',
    },
    {
      customTag: 'STUDENT_CONSULTATION_COMPLETED_FEEDBACK_THANKS',
      role: 'STUDENT',
      subject: 'Thanks for completing your consultation',
      heading: 'Your consultation is complete',
      intro:
        'Thank you for attending your session. We would love your feedback to improve your experience.',
      ctaLabel: 'Leave Feedback',
      ctaUrl: '{{app_url}}/consultation',
    },
    {
      customTag: 'STUDENT_REFUND_PROCESSED',
      role: 'STUDENT',
      subject: 'Refund processed',
      heading: 'Your refund has been processed',
      intro: 'Refund amount: {{refund_amount}} {{currency}}.',
      ctaLabel: 'View Billing History',
      ctaUrl: '{{app_url}}/billing',
    },
    {
      customTag: 'STUDENT_PLAN_PURCHASED',
      role: 'STUDENT',
      subject: 'Plan purchase confirmed',
      heading: 'Your subscription is active',
      intro: 'Plan: {{plan_name}}. Amount: {{amount}} {{currency}}.',
      ctaLabel: 'View Subscription',
      ctaUrl: '{{app_url}}/billing',
    },
    {
      customTag: 'STUDENT_PLAN_EXPIRED',
      role: 'STUDENT',
      subject: 'Your plan has expired',
      heading: 'Your subscription has expired',
      intro:
        'Your current plan has expired. Renew to continue full access to premium tools.',
      ctaLabel: 'Renew Subscription',
      ctaUrl: '{{app_url}}/billing',
    },
    {
      customTag: 'STUDENT_JOB_MATCH_READY',
      role: 'STUDENT',
      subject: 'Job match analysis is ready',
      heading: 'Your job match report is ready',
      intro: 'Job title: {{job_title}}. Match score: {{match_score}}.',
      ctaLabel: 'View Job Match',
      ctaUrl: '{{app_url}}/job-match',
    },
    {
      customTag: 'STUDENT_COVER_LETTER_GENERATED',
      role: 'STUDENT',
      subject: 'Cover letter generated',
      heading: 'Your cover letter is ready',
      intro: 'Generated for {{job_title}} at {{company_name}}.',
      ctaLabel: 'Open Cover Letters',
      ctaUrl: '{{app_url}}/cover-letters',
    },
    {
      customTag: 'STUDENT_RESUME_GENERATED',
      role: 'STUDENT',
      subject: 'Resume generated',
      heading: 'Your resume is ready',
      intro: 'Resume headline: {{resume_headline}}.',
      ctaLabel: 'Open Resume Builder',
      ctaUrl: '{{app_url}}/resume-builder',
    },
    {
      customTag: 'STUDENT_ATS_READY',
      role: 'STUDENT',
      subject: 'ATS score report is ready',
      heading: 'Your ATS analysis is complete',
      intro: 'Resume: {{resume_headline}}. ATS score: {{ats_score}}.',
      ctaLabel: 'View ATS Report',
      ctaUrl: '{{app_url}}/resume-builder/ats',
    },
    {
      customTag: 'STUDENT_NEW_JOBS_ADDED',
      role: 'STUDENT',
      subject: 'New jobs were added for your profile',
      heading: 'Fresh opportunities are available',
      intro: 'New jobs matching your profile were added today.',
      ctaLabel: 'Explore Jobs',
      ctaUrl: '{{app_url}}/jobs',
    },
    {
      customTag: 'AUTHOR_REQUEST_APPROVED',
      role: 'AUTHOR',
      subject: 'Author request approved',
      heading: 'Your author request was approved',
      intro: 'You can now create and submit articles for moderation.',
      ctaLabel: 'Open Author Dashboard',
      ctaUrl: '{{app_url}}/resources/author',
    },
    {
      customTag: 'AUTHOR_ARTICLE_APPROVED',
      role: 'AUTHOR',
      subject: 'Article approved',
      heading: 'Your article has been approved',
      intro: 'Great news. "{{article_title}}" is now published.',
      ctaLabel: 'View Article',
      ctaUrl: '{{app_url}}/resources/author',
    },
    {
      customTag: 'AUTHOR_ARTICLE_REJECTED',
      role: 'AUTHOR',
      subject: 'Article needs revision',
      heading: 'Your article requires updates',
      intro:
        '"{{article_title}}" was not approved yet. Reviewer notes: {{review_notes}}.',
      ctaLabel: 'Revise Article',
      ctaUrl: '{{app_url}}/resources/author',
    },
    {
      customTag: 'CONSULTANT_NEW_BOOKING',
      role: 'CONSULTANT',
      subject: 'New consultation booking',
      heading: 'You have a new booking',
      intro: 'Date: {{consultation_date}}. Time: {{consultation_time}}.',
      ctaLabel: 'View Your Calendar',
      ctaUrl: '{{app_url}}/consultant/sessions',
    },
    {
      customTag: 'CONSULTANT_BOOKING_CANCELLED',
      role: 'CONSULTANT',
      subject: 'Consultation booking cancelled',
      heading: 'A consultation booking was cancelled',
      intro: 'Reason: {{cancellation_reason}}.',
      ctaLabel: 'View Schedule',
      ctaUrl: '{{app_url}}/consultant/sessions',
    },
    {
      customTag: 'CONSULTANT_WITHDRAWAL_PROCESSED',
      role: 'CONSULTANT',
      subject: 'Withdrawal processed',
      heading: 'Your withdrawal has been processed',
      intro: 'Payout amount: {{withdrawal_amount}} {{currency}}.',
      ctaLabel: 'View Payout History',
      ctaUrl: '{{app_url}}/consultant/settings?tab=payment',
    },
    {
      customTag: 'AGENT_NEW_JOBSEEKER_ASSIGNED',
      role: 'AGENT',
      subject: 'New job seeker assigned',
      heading: 'A new job seeker has been assigned to you',
      intro: 'Job seeker: {{jobseeker_name}} ({{jobseeker_email}}).',
      ctaLabel: 'Open Agent Workspace',
      ctaUrl: '{{app_url}}/self-marketing/agent',
    },
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const row of this.configRows) {
      await queryRunner.query(
        `
        INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
        VALUES ($1, $2, $3, NOW(), NOW())
        ON CONFLICT (key)
        DO UPDATE SET
          value = EXCLUDED.value,
          description = EXCLUDED.description,
          updated_on = NOW()
        `,
        [row.key, row.value, row.description],
      );
    }

    const columnRows: Array<{ column_name: string }> = await queryRunner.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'md' AND table_name = 'templates'
      `,
    );

    const columnSet = new Set(
      columnRows
        .map((row) =>
          String(row.column_name || '')
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    );

    for (const template of this.templates) {
      await this.upsertTemplate(queryRunner, columnSet, template);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tags = this.templates.map((template) =>
      template.customTag.toLowerCase(),
    );

    await queryRunner.query(
      `
      DELETE FROM md.templates
      WHERE template_type_id = 3
        AND LOWER(custom_tag) = ANY($1)
      `,
      [tags],
    );

    await queryRunner.query(
      `
      DELETE FROM md.config_keys
      WHERE key = ANY($1)
      `,
      [this.configRows.map((row) => row.key)],
    );
  }

  private async upsertTemplate(
    queryRunner: QueryRunner,
    columnSet: Set<string>,
    template: TemplateSeed,
  ): Promise<void> {
    const hasTemplateRole = columnSet.has('template_role');
    const roleId = hasTemplateRole
      ? await this.resolveRoleId(queryRunner, template.role)
      : null;

    if (hasTemplateRole) {
      if (roleId !== null) {
        await queryRunner.query(
          `
          DELETE FROM md.templates
          WHERE template_type_id = 3
            AND LOWER(custom_tag) = LOWER($1)
            AND (
              COALESCE(NULLIF(TRIM(template_role::text), ''), '') = $2
              OR UPPER(COALESCE(template_role::text, '')) = $3
            )
          `,
          [template.customTag, String(roleId), template.role],
        );
      } else {
        await queryRunner.query(
          `
          DELETE FROM md.templates
          WHERE template_type_id = 3
            AND LOWER(custom_tag) = LOWER($1)
            AND UPPER(COALESCE(template_role::text, '')) = $2
          `,
          [template.customTag, template.role],
        );
      }
    } else {
      await queryRunner.query(
        `
        DELETE FROM md.templates
        WHERE template_type_id = 3
          AND LOWER(custom_tag) = LOWER($1)
        `,
        [template.customTag],
      );
    }

    const templateName = this.customTagToName(template.customTag);
    const description = `${template.role} transactional email template for ${template.customTag}`;
    const html = this.buildTemplateHtml(
      template.heading,
      template.intro,
      template.ctaLabel,
      template.ctaUrl,
    );

    const columns: string[] = [];
    const values: string[] = [];
    const params: unknown[] = [];

    const pushValue = (column: string, value: unknown): void => {
      columns.push(column);
      params.push(value);
      values.push(`$${params.length}`);
    };

    const pushNow = (column: string): void => {
      columns.push(column);
      values.push('NOW()');
    };

    if (columnSet.has('template_name')) {
      pushValue('template_name', templateName);
    }
    if (columnSet.has('description')) {
      pushValue('description', description);
    }
    if (columnSet.has('html_code')) {
      pushValue('html_code', html);
    }
    if (columnSet.has('custom_tag')) {
      pushValue('custom_tag', template.customTag);
    }
    if (columnSet.has('template_type')) {
      pushValue('template_type', 'email');
    }
    if (columnSet.has('template_type_id')) {
      pushValue('template_type_id', 3);
    }
    if (columnSet.has('template_role')) {
      pushValue('template_role', roleId ?? template.role);
    }
    if (columnSet.has('email_subject')) {
      pushValue('email_subject', template.subject);
    }
    if (columnSet.has('status')) {
      pushValue('status', true);
    }
    if (columnSet.has('is_active')) {
      pushValue('is_active', true);
    }
    if (columnSet.has('created_on')) {
      pushNow('created_on');
    }
    if (columnSet.has('updated_on')) {
      pushNow('updated_on');
    }

    if (!columns.length) {
      return;
    }

    await queryRunner.query(
      `INSERT INTO md.templates (${columns.join(', ')}) VALUES (${values.join(', ')})`,
      params,
    );
  }

  private async resolveRoleId(
    queryRunner: QueryRunner,
    role: TemplateSeed['role'],
  ): Promise<number | null> {
    const normalized = role.toUpperCase();

    let candidates: string[] = [];
    switch (normalized) {
      case 'ADMIN':
        candidates = ['admin'];
        break;
      case 'STUDENT':
        candidates = ['job seeker', 'student'];
        break;
      case 'AUTHOR':
        candidates = ['author'];
        break;
      case 'CONSULTANT':
        candidates = ['consultant'];
        break;
      case 'AGENT':
        candidates = ['agent'];
        break;
      default:
        candidates = [normalized.toLowerCase()];
        break;
    }

    try {
      const placeholders = candidates.map((_, idx) => `$${idx + 1}`).join(', ');
      const preferred = candidates[0];

      const rows: Array<{ id: number }> = await queryRunner.query(
        `
        SELECT id
        FROM md.roles
        WHERE LOWER(name) IN (${placeholders})
        ORDER BY CASE WHEN LOWER(name) = $${candidates.length + 1} THEN 0 ELSE 1 END
        LIMIT 1
        `,
        [...candidates, preferred],
      );

      return rows.length ? Number(rows[0].id) : null;
    } catch {
      return null;
    }
  }

  private customTagToName(customTag: string): string {
    return customTag
      .toLowerCase()
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private buildTemplateHtml(
    heading: string,
    intro: string,
    ctaLabel = 'Open CareerPanda',
    ctaUrl = '{{app_url}}',
  ): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${heading}</title>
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
              <h1 style="margin:0 0 14px 0;font-size:24px;line-height:1.3;color:#0f172a;">${heading}</h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#334155;">Hi {{name}},</p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#334155;">${intro}</p>
              <a href="${ctaUrl}" style="display:inline-block;padding:12px 20px;background:#0ea5e9;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:10px;">${ctaLabel}</a>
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
</html>`;
  }
}
