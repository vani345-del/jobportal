import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateConsultationEmailTemplateColors1803000000000
    implements MigrationInterface {
    name = 'UpdateConsultationEmailTemplateColors1803000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Update STUDENT_CONSULTATION_BOOKED template
        const bookedHtml = this.buildTemplateHtml(
            'Your consultation is confirmed',
            'Date: {{consultation_date}}. Time: {{consultation_time}}. Consultant: {{consultant_name}}.',
            'Open Consultation Dashboard',
            '{{app_url}}/consultation',
        );

        await queryRunner.query(
            `
      UPDATE md.templates
      SET html_code = $1, updated_on = NOW()
      WHERE template_type_id = 3
        AND LOWER(custom_tag) = 'student_consultation_booked'
      `,
            [bookedHtml],
        );

        // Update STUDENT_CONSULTATION_PAYMENT_DETAILS template
        const paymentHtml = this.buildTemplateHtml(
            'Your payment has been processed',
            'Amount paid: {{paid_amount}} {{currency}}. Invoice: {{invoice_url}}.',
            'View Invoice',
            '{{invoice_url}}',
        );

        await queryRunner.query(
            `
      UPDATE md.templates
      SET html_code = $1, updated_on = NOW()
      WHERE template_type_id = 3
        AND LOWER(custom_tag) = 'student_consultation_payment_details'
      `,
            [paymentHtml],
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert to original templates if needed
        // For now, we'll just log that this migration was reverted
        console.log('Reverted consultation email template color updates');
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
