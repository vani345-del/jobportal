/**
 * SendGrid Suppression Service
 *
 * Queries SendGrid's Suppression APIs to retrieve failed delivery data
 * for a campaign's time window. Replaces the local campaign_failed_deliveries
 * table as the source of failure information.
 *
 * Endpoints used:
 *   GET /v3/suppression/bounces
 *   GET /v3/suppression/blocks
 *   GET /v3/suppression/spam_reports
 *
 * Results are cached per campaign for 5 minutes to avoid excessive API calls.
 *
 * @requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
 */

import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { FailedDeliveryDto } from '../dto';
import { FailureCategory } from '../entities';
import { EMAIL_CONFIG_KEYS } from '../../email/email.constants';

/**
 * Raw entry returned by SendGrid suppression endpoints
 */
interface SendGridSuppressionEntry {
  email: string;
  created: number; // Unix timestamp
  reason?: string;
  status?: string;
  error_id?: string;
}

/**
 * Cache entry
 */
interface CacheEntry {
  data: FailedDeliveryDto[];
  expiresAt: number;
}

@Injectable()
export class SendGridSuppressionService {
  private readonly logger = new Logger(SendGridSuppressionService.name);
  private readonly cache = new Map<number, CacheEntry>();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Fetch failed deliveries for a campaign from SendGrid Suppression APIs.
   * Results are filtered to the campaign's started_at → completed_at window.
   *
   * @param campaignId - Campaign ID (used as cache key)
   * @param startedAt - Campaign start time (filter lower bound)
   * @param completedAt - Campaign completion time (filter upper bound)
   * @returns Array of failed delivery DTOs in the same shape as the old table
   *
   * @requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
   */
  async getFailuresForCampaign(
    campaignId: number,
    startedAt: Date | null,
    completedAt: Date | null,
  ): Promise<FailedDeliveryDto[]> {
    // Return empty if no time window available
    if (!startedAt) {
      this.logger.warn(
        `Campaign ${campaignId} has no started_at — cannot query SendGrid suppressions`,
      );
      return [];
    }

    // Check cache
    const cached = this.cache.get(campaignId);
    if (cached && cached.expiresAt > Date.now()) {
      this.logger.debug(
        `Returning cached suppression data for campaign ${campaignId}`,
      );
      return cached.data;
    }

    const apiKey = await this.getApiKey();
    if (!apiKey) {
      this.logger.warn(
        'SENDGRID_API_KEY not configured — cannot query suppression lists',
      );
      return [];
    }

    const startUnix = Math.floor(startedAt.getTime() / 1000);
    const endUnix = completedAt
      ? Math.floor(completedAt.getTime() / 1000)
      : Math.floor(Date.now() / 1000);

    const results: FailedDeliveryDto[] = [];

    // Fetch bounces, blocks, and spam reports in parallel
    const [bounces, blocks, spamReports] = await Promise.allSettled([
      this.fetchSuppressions(
        apiKey,
        '/v3/suppression/bounces',
        startUnix,
        endUnix,
      ),
      this.fetchSuppressions(
        apiKey,
        '/v3/suppression/blocks',
        startUnix,
        endUnix,
      ),
      this.fetchSuppressions(
        apiKey,
        '/v3/suppression/spam_reports',
        startUnix,
        endUnix,
      ),
    ]);

    if (bounces.status === 'fulfilled') {
      for (const entry of bounces.value) {
        results.push(this.mapToDto(entry, 'bounce'));
      }
    } else {
      this.logger.warn(`Failed to fetch bounces: ${bounces.reason?.message}`);
    }

    if (blocks.status === 'fulfilled') {
      for (const entry of blocks.value) {
        results.push(this.mapToDto(entry, 'block'));
      }
    } else {
      this.logger.warn(`Failed to fetch blocks: ${blocks.reason?.message}`);
    }

    if (spamReports.status === 'fulfilled') {
      for (const entry of spamReports.value) {
        results.push(this.mapToDto(entry, 'spam'));
      }
    } else {
      this.logger.warn(
        `Failed to fetch spam reports: ${spamReports.reason?.message}`,
      );
    }

    // Deduplicate by email (keep first occurrence)
    const seen = new Set<string>();
    const deduplicated = results.filter((r) => {
      if (seen.has(r.recipientEmail)) return false;
      seen.add(r.recipientEmail);
      return true;
    });

    // Sort by created_at descending
    deduplicated.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Cache the result
    this.cache.set(campaignId, {
      data: deduplicated,
      expiresAt: Date.now() + this.CACHE_TTL_MS,
    });

    this.logger.debug(
      `Fetched ${deduplicated.length} suppression entries for campaign ${campaignId}`,
    );

    return deduplicated;
  }

  /**
   * Fetch entries from a SendGrid suppression endpoint
   */
  private async fetchSuppressions(
    apiKey: string,
    endpoint: string,
    startTime: number,
    endTime: number,
  ): Promise<SendGridSuppressionEntry[]> {
    const url = new URL(`https://api.sendgrid.com${endpoint}`);
    url.searchParams.set('start_time', String(startTime));
    url.searchParams.set('end_time', String(endTime));
    url.searchParams.set('limit', '500');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(
        `SendGrid ${endpoint} returned ${response.status}: ${response.statusText}`,
      );
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }

  /**
   * Map a SendGrid suppression entry to FailedDeliveryDto
   */
  private mapToDto(
    entry: SendGridSuppressionEntry,
    type: 'bounce' | 'block' | 'spam',
  ): FailedDeliveryDto {
    return {
      id: 0, // No local ID
      campaignId: 0, // Filled by caller if needed
      recipientEmail: entry.email,
      failureReason: entry.reason || this.getDefaultReason(type),
      failureCategory: this.categorize(type, entry.reason, entry.status),
      errorCode: entry.error_id || entry.status || null,
      createdAt: new Date(entry.created * 1000),
    };
  }

  /**
   * Map suppression type + reason to FailureCategory enum
   */
  private categorize(
    type: 'bounce' | 'block' | 'spam',
    reason?: string,
    status?: string,
  ): FailureCategory {
    if (type === 'spam') {
      return FailureCategory.SPAM_REPORTED;
    }

    const reasonLower = (reason || '').toLowerCase();
    const statusLower = (status || '').toLowerCase();

    if (reasonLower.includes('invalid') || statusLower.includes('invalid')) {
      return FailureCategory.INVALID_ADDRESS;
    }
    if (reasonLower.includes('full') || reasonLower.includes('quota')) {
      return FailureCategory.MAILBOX_FULL;
    }
    if (reasonLower.includes('timeout') || reasonLower.includes('timed out')) {
      return FailureCategory.SERVER_TIMEOUT;
    }
    if (reasonLower.includes('rate') || reasonLower.includes('throttl')) {
      return FailureCategory.RATE_LIMITED;
    }
    if (type === 'bounce') {
      return FailureCategory.BOUNCED;
    }

    return FailureCategory.OTHER;
  }

  /**
   * Get a human-readable default reason for a suppression type
   */
  private getDefaultReason(type: 'bounce' | 'block' | 'spam'): string {
    switch (type) {
      case 'bounce':
        return 'Email bounced';
      case 'block':
        return 'Email blocked by recipient server';
      case 'spam':
        return 'Recipient marked email as spam';
    }
  }

  /**
   * Retrieve the SendGrid API key from md.config_keys
   */
  private async getApiKey(): Promise<string | null> {
    try {
      const rows: Array<{ value: string | null }> = await this.dataSource.query(
        `SELECT value FROM md.config_keys WHERE key = $1 LIMIT 1`,
        [EMAIL_CONFIG_KEYS.apiKey],
      );
      return rows[0]?.value || null;
    } catch {
      return null;
    }
  }
}
