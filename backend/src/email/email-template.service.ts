import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EmailTemplateRole } from './email.types';
import { EMAIL_CONFIG_KEYS } from './email.constants';
import { EmailConfigService } from './email-config.service';

interface TemplateMetadata {
  loadedAt: number;
  templateColumns: Set<string>;
  templateTypeColumns: Set<string>;
  hasTemplateTypeTable: boolean;
}

interface TemplateCacheRecord {
  expiresAt: number;
  value: ResolvedEmailTemplate | null;
}

export interface ResolvedEmailTemplate {
  id: number | null;
  name: string;
  html: string;
  subject: string;
  customTag: string;
  templateRole: string | null;
}

@Injectable()
export class EmailTemplateService {
  private readonly logger = new Logger(EmailTemplateService.name);
  private metadata: TemplateMetadata | null = null;
  private readonly metadataTtlMs = 5 * 60_000;
  private readonly cache = new Map<string, TemplateCacheRecord>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly emailConfigService: EmailConfigService,
  ) {}

  async getTemplate(
    customTag: string,
    role: EmailTemplateRole,
  ): Promise<ResolvedEmailTemplate | null> {
    const normalizedTag = String(customTag || '').trim();
    const normalizedRole = String(role || '').trim().toUpperCase();
    if (!normalizedTag) {
      return null;
    }

    const cacheKey = `${normalizedTag}::${normalizedRole}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const metadata = await this.getMetadata();
    const templateTypeId = await this.emailConfigService.getNumber(
      EMAIL_CONFIG_KEYS.templateTypeId,
      3,
    );

    const selectSubject = metadata.templateColumns.has('email_subject')
      ? `COALESCE(NULLIF(TRIM(t.email_subject), ''), t.template_name, 'CareerPanda Update')`
      : `COALESCE(t.template_name, 'CareerPanda Update')`;

    const selectTemplateRole = metadata.templateColumns.has('template_role')
      ? `t.template_role`
      : `NULL::varchar`;

    const params: unknown[] = [];
    const pushParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    const whereParts: string[] = [];
    whereParts.push(`LOWER(t.custom_tag) = LOWER(${pushParam(normalizedTag)})`);

    if (metadata.templateColumns.has('template_type_id')) {
      whereParts.push(`t.template_type_id = ${pushParam(templateTypeId)}`);
    }

    if (metadata.templateColumns.has('status') && metadata.templateColumns.has('is_active')) {
      whereParts.push(`COALESCE(t.status, t.is_active, TRUE) = TRUE`);
    } else if (metadata.templateColumns.has('status')) {
      whereParts.push(`t.status = TRUE`);
    } else if (metadata.templateColumns.has('is_active')) {
      whereParts.push(`t.is_active = TRUE`);
    }

    if (metadata.templateColumns.has('template_role')) {
      whereParts.push(
        `(UPPER(COALESCE(t.template_role, '')) = ${pushParam(normalizedRole)} OR t.template_role IS NULL OR TRIM(t.template_role) = '')`,
      );
    }

    if (metadata.hasTemplateTypeTable && metadata.templateTypeColumns.has('status')) {
      whereParts.push(`COALESCE(tt.status, TRUE) = TRUE`);
    }

    const orderParts: string[] = [];
    if (metadata.templateColumns.has('template_role')) {
      orderParts.push(
        `CASE
          WHEN UPPER(COALESCE(t.template_role, '')) = ${pushParam(normalizedRole)} THEN 0
          WHEN t.template_role IS NULL OR TRIM(t.template_role) = '' THEN 1
          ELSE 2
        END`,
      );
    }

    if (metadata.templateColumns.has('updated_on')) {
      orderParts.push('t.updated_on DESC');
    } else if (metadata.templateColumns.has('created_on')) {
      orderParts.push('t.created_on DESC');
    } else {
      orderParts.push('t.id DESC');
    }

    const joinClause = metadata.hasTemplateTypeTable
      ? 'LEFT JOIN md.templates_type tt ON tt.id = t.template_type_id'
      : '';

    const sql = `
      SELECT
        t.id,
        t.template_name,
        t.html_code,
        ${selectSubject} AS email_subject,
        ${selectTemplateRole} AS template_role,
        t.custom_tag
      FROM md.templates t
      ${joinClause}
      WHERE ${whereParts.join(' AND ')}
      ORDER BY ${orderParts.join(', ')}
      LIMIT 1
    `;

    let resolved: ResolvedEmailTemplate | null = null;

    try {
      const rows = await this.dataSource.query(sql, params);
      const row = rows?.[0];
      if (row) {
        resolved = {
          id: row.id ? Number(row.id) : null,
          name: String(row.template_name || row.custom_tag || 'Email Template'),
          html: String(row.html_code || ''),
          subject: String(row.email_subject || row.template_name || 'CareerPanda Update'),
          customTag: String(row.custom_tag || normalizedTag),
          templateRole: row.template_role ? String(row.template_role) : null,
        };
      }
    } catch (error) {
      this.logger.error(
        `Failed to resolve template ${normalizedTag} for role ${normalizedRole}: ${error?.message || error}`,
      );
    }

    const ttlSeconds = await this.emailConfigService.getNumber(
      EMAIL_CONFIG_KEYS.templateCacheTtlSeconds,
      300,
    );

    this.cache.set(cacheKey, {
      value: resolved,
      expiresAt: Date.now() + Math.max(ttlSeconds, 10) * 1000,
    });

    return resolved;
  }

  private async getMetadata(): Promise<TemplateMetadata> {
    if (this.metadata && this.metadata.loadedAt + this.metadataTtlMs > Date.now()) {
      return this.metadata;
    }

    const templateColumnsRows: Array<{ column_name: string }> = await this.dataSource.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'md' AND table_name = 'templates'
      `,
    );

    const templateTypeColumnsRows: Array<{ column_name: string }> = await this.dataSource.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'md' AND table_name = 'templates_type'
      `,
    );

    this.metadata = {
      loadedAt: Date.now(),
      templateColumns: new Set(
        templateColumnsRows
          .map((row) => String(row.column_name || '').trim().toLowerCase())
          .filter(Boolean),
      ),
      templateTypeColumns: new Set(
        templateTypeColumnsRows
          .map((row) => String(row.column_name || '').trim().toLowerCase())
          .filter(Boolean),
      ),
      hasTemplateTypeTable: templateTypeColumnsRows.length > 0,
    };

    return this.metadata;
  }

  clearCache(): void {
    this.cache.clear();
    this.metadata = null;
  }
}
