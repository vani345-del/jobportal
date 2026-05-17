/**
 * Campaign Template Service
 *
 * Handles campaign email template operations including:
 * - Template preview rendering with sample data
 * - Placeholder replacement for campaign emails
 *
 * @requirements 15.1, 15.2, 15.6
 */

import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EmailTemplateService } from '../../email/email-template.service';
import { EmailRendererService } from '../../email/email-renderer.service';
import { EmailConfigService } from '../../email/email-config.service';
import {
  CAMPAIGN_TEMPLATE_ROLE,
  CAMPAIGN_CUSTOM_TAG,
  CAMPAIGN_CONFIG_KEYS,
} from '../constants/campaign.constants';

/**
 * Sample data for template preview
 */
export interface PreviewSampleData {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  subject?: string;
  body?: string;
}

/**
 * Result of template preview rendering
 */
export interface TemplatePreviewResult {
  html: string;
  subject: string;
  plainText?: string;
}

/**
 * Default sample data for preview
 */
const DEFAULT_SAMPLE_DATA: PreviewSampleData = {
  name: 'John Doe',
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@example.com',
  subject: 'Your Career Update from CareerPanda',
  body: `<p>Hi {{first_name}},</p>
<p>We have exciting news to share with you about new career opportunities that match your profile!</p>
<p>Check out the latest job openings and resources we've curated just for you.</p>
<p>Best regards,<br>The CareerPanda Team</p>`,
};

@Injectable()
export class CampaignTemplateService {
  private readonly logger = new Logger(CampaignTemplateService.name);

  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly emailRendererService: EmailRendererService,
    private readonly emailConfigService: EmailConfigService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Render a preview of the campaign email template with sample data
   *
   * @param sampleData - Optional sample data to use for preview
   * @returns Rendered template preview
   *
   * @requirements 15.6
   */
  async renderPreview(
    sampleData?: PreviewSampleData,
  ): Promise<TemplatePreviewResult> {
    // Merge provided sample data with defaults
    const data = {
      ...DEFAULT_SAMPLE_DATA,
      ...sampleData,
    };

    // Get the campaign template
    const template = await this.emailTemplateService.getTemplate(
      CAMPAIGN_CUSTOM_TAG,
      CAMPAIGN_TEMPLATE_ROLE,
    );

    if (!template) {
      this.logger.warn('Campaign template not found, using fallback template');
      return this.renderFallbackPreview(data);
    }

    // Build variables for template rendering
    const variables = await this.buildTemplateVariables(data);

    // First pass: render the body content with user variables
    const renderedBody = this.emailRendererService.renderTemplate(
      data.body || DEFAULT_SAMPLE_DATA.body || '',
      variables,
    );

    // Update variables with rendered body
    variables.body = renderedBody;

    // Second pass: render the full template with all variables
    const renderedHtml = this.emailRendererService.renderTemplate(
      template.html,
      variables,
    );

    // Render subject
    const renderedSubject = this.emailRendererService.renderSubject(
      data.subject || template.subject,
      variables,
    );

    return {
      html: renderedHtml,
      subject: renderedSubject,
    };
  }

  /**
   * Render a preview for a specific campaign
   *
   * @param campaignId - Campaign ID
   * @param subject - Campaign subject
   * @param bodyContent - Campaign body content
   * @param sampleData - Optional sample recipient data
   * @returns Rendered template preview
   *
   * @requirements 15.6
   */
  async renderCampaignPreview(
    campaignId: number,
    subject: string,
    bodyContent: string,
    sampleData?: Partial<PreviewSampleData>,
  ): Promise<TemplatePreviewResult> {
    const data: PreviewSampleData = {
      ...DEFAULT_SAMPLE_DATA,
      ...sampleData,
      subject,
      body: bodyContent,
    };

    return this.renderPreview(data);
  }

  /**
   * Build template variables including config values
   *
   * @param data - Sample data for preview
   * @returns Variables object for template rendering
   */
  private async buildTemplateVariables(
    data: PreviewSampleData,
  ): Promise<Record<string, unknown>> {
    // Get config values
    const appUrl = await this.getConfigValue(
      'APP_URL',
      'https://careerpanda.ai',
    );
    const companyAddress = await this.getConfigValue(
      CAMPAIGN_CONFIG_KEYS.senderName,
      'CareerPanda Inc., 123 Career Street, San Francisco, CA 94102, USA',
    );
    const unsubscribeUrl = await this.getConfigValue(
      'CAMPAIGN_UNSUBSCRIBE_URL',
      'https://careerpanda.ai/unsubscribe',
    );

    // Build variables
    return {
      // User data
      name: data.name || DEFAULT_SAMPLE_DATA.name,
      first_name: data.first_name || DEFAULT_SAMPLE_DATA.first_name,
      last_name: data.last_name || DEFAULT_SAMPLE_DATA.last_name,
      email: data.email || DEFAULT_SAMPLE_DATA.email,

      // Campaign content
      subject: data.subject || DEFAULT_SAMPLE_DATA.subject,
      body: data.body || DEFAULT_SAMPLE_DATA.body,

      // Config values
      app_url: appUrl,
      company_address: companyAddress,
      unsubscribe_link: `${unsubscribeUrl}?email=${encodeURIComponent(data.email || DEFAULT_SAMPLE_DATA.email || '')}`,
      current_year: new Date().getFullYear().toString(),
    };
  }

  /**
   * Get a config value from the database
   *
   * @param key - Config key
   * @param defaultValue - Default value if not found
   * @returns Config value
   */
  private async getConfigValue(
    key: string,
    defaultValue: string,
  ): Promise<string> {
    try {
      const result = await this.dataSource.query(
        `SELECT value FROM md.config_keys WHERE key = $1 LIMIT 1`,
        [key],
      );
      return result?.[0]?.value || defaultValue;
    } catch (error) {
      this.logger.warn(
        `Failed to get config value for ${key}: ${error.message}`,
      );
      return defaultValue;
    }
  }

  /**
   * Render a fallback preview when template is not found
   *
   * @param data - Sample data for preview
   * @returns Fallback template preview
   */
  private async renderFallbackPreview(
    data: PreviewSampleData,
  ): Promise<TemplatePreviewResult> {
    const variables = await this.buildTemplateVariables(data);

    // Render body content
    const renderedBody = this.emailRendererService.renderTemplate(
      data.body || DEFAULT_SAMPLE_DATA.body || '',
      variables,
    );

    // Simple fallback HTML template
    const fallbackHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${data.subject || 'CareerPanda Email'}</title>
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
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${renderedBody}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 24px 26px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div>This email was sent to ${variables.email}.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or visit ${variables.app_url}.</div>
              <div style="margin-top:6px;">If you no longer want marketing emails, <a href="${variables.unsubscribe_link}" style="color:#0ea5e9;">unsubscribe here</a>.</div>
              <div style="margin-top:12px;font-size:11px;color:#94a3b8;">${variables.company_address}</div>
              <div style="margin-top:8px;font-size:11px;color:#94a3b8;">&copy; ${variables.current_year} CareerPanda. All rights reserved.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return {
      html: fallbackHtml,
      subject:
        data.subject || DEFAULT_SAMPLE_DATA.subject || 'CareerPanda Email',
    };
  }
}
