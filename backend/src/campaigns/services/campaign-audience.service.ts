import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AudienceFilterDto } from '../dto';
import { TargetAudience, RecipientStatus } from '../entities';

/**
 * Recipient information for campaign population
 */
export interface RecipientInfo {
  userId: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

/**
 * Location with user count for audience targeting
 */
export interface LocationWithCount {
  location: string;
  userCount: number;
}

/**
 * Simple in-memory cache entry
 */
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

/**
 * CampaignAudienceService
 *
 * Handles audience targeting for email campaigns including:
 * - Estimating reach based on targeting criteria
 * - Fetching recipient data for campaign population
 * - Managing location data with caching
 * - Populating campaign recipients table
 *
 * Uses raw SQL queries via DataSource for better performance with large datasets.
 *
 * @requirements 3.3, 3.4, 3.5, 3.6, 3.7, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6
 */
@Injectable()
export class CampaignAudienceService {
  private readonly logger = new Logger(CampaignAudienceService.name);

  /**
   * In-memory cache for location data
   * Cache duration: 5 minutes (300000ms)
   */
  private locationCache: Map<string, CacheEntry<LocationWithCount[]>> = new Map();
  private readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

  /**
   * Batch size for inserting recipients
   */
  private readonly BATCH_INSERT_SIZE = 1000;

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Estimate the number of users matching the given audience criteria
   *
   * @param filter - Audience filter criteria
   * @returns Number of users matching the criteria with valid emails
   *
   * @requirements 3.4, 3.6
   */
  async estimateReach(filter: AudienceFilterDto): Promise<number> {
    const { sql, params } = this.buildAudienceQuery(filter, true);

    try {
      const result = await this.dataSource.query(sql, params);
      return parseInt(result[0]?.count || '0', 10);
    } catch (error) {
      this.logger.error(`Failed to estimate reach: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Fetch user data for recipients matching the audience criteria
   *
   * @param filter - Audience filter criteria
   * @returns Array of recipient information
   *
   * @requirements 3.5, 3.6
   */
  async getRecipients(filter: AudienceFilterDto): Promise<RecipientInfo[]> {
    const { sql, params } = this.buildAudienceQuery(filter, false);

    try {
      const results = await this.dataSource.query(sql, params);
      return results.map((row: any) => ({
        userId: parseInt(row.id, 10),
        email: row.email,
        firstName: row.first_name || null,
        lastName: row.last_name || null,
      }));
    } catch (error) {
      this.logger.error(`Failed to get recipients: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Get distinct locations with user counts
   * Results are cached for 5 minutes to reduce database load
   *
   * @param search - Optional search string for filtering locations
   * @returns Array of locations with user counts
   *
   * @requirements 16.1, 16.2, 16.3, 16.4, 16.5, 16.6
   */
  async getLocations(search?: string): Promise<LocationWithCount[]> {
    const cacheKey = `locations:${search || 'all'}`;
    const cached = this.locationCache.get(cacheKey);

    // Return cached data if still valid
    if (cached && cached.expiresAt > Date.now()) {
      this.logger.debug(`Returning cached locations for key: ${cacheKey}`);
      return cached.data;
    }

    try {
      // Build query to aggregate locations from both city and location columns
      // Filter out NULL, empty, and whitespace-only values
      let sql = `
        WITH location_data AS (
          SELECT TRIM(city) as loc FROM cp.users 
          WHERE city IS NOT NULL AND TRIM(city) != '' 
            AND email IS NOT NULL AND TRIM(email) != ''
          UNION ALL
          SELECT TRIM(location) as loc FROM cp.users 
          WHERE location IS NOT NULL AND TRIM(location) != ''
            AND email IS NOT NULL AND TRIM(email) != ''
        )
        SELECT loc as location, COUNT(*) as user_count
        FROM location_data
      `;

      const params: unknown[] = [];

      if (search && search.trim()) {
        sql += ` WHERE LOWER(loc) LIKE LOWER($1)`;
        params.push(`%${search.trim()}%`);
      }

      sql += `
        GROUP BY loc
        ORDER BY user_count DESC, loc ASC
      `;

      const results = await this.dataSource.query(sql, params);

      const locations: LocationWithCount[] = results.map((row: any) => ({
        location: row.location,
        userCount: parseInt(row.user_count, 10),
      }));

      // Cache the results
      this.locationCache.set(cacheKey, {
        data: locations,
        expiresAt: Date.now() + this.CACHE_DURATION_MS,
      });

      this.logger.debug(`Cached ${locations.length} locations for key: ${cacheKey}`);
      return locations;
    } catch (error) {
      this.logger.error(`Failed to get locations: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Populate the campaign_recipients table with users matching the filter
   * Uses batch inserts for performance (1000 recipients at a time)
   *
   * @param campaignId - The campaign ID to populate recipients for
   * @param filter - Audience filter criteria
   * @returns Number of recipients inserted
   *
   * @requirements 3.3, 3.5
   */
  async populateRecipients(
    campaignId: number,
    filter: AudienceFilterDto,
  ): Promise<number> {
    try {
      // Get all recipients matching the filter
      const recipients = await this.getRecipients(filter);

      if (recipients.length === 0) {
        this.logger.warn(`No recipients found for campaign ${campaignId}`);
        return 0;
      }

      this.logger.log(
        `Populating ${recipients.length} recipients for campaign ${campaignId}`,
      );

      let totalInserted = 0;

      // Process in batches
      for (let i = 0; i < recipients.length; i += this.BATCH_INSERT_SIZE) {
        const batch = recipients.slice(i, i + this.BATCH_INSERT_SIZE);
        const batchNumber = Math.floor(i / this.BATCH_INSERT_SIZE) + 1;

        // Build batch insert query
        const values: unknown[] = [];
        const placeholders: string[] = [];

        batch.forEach((recipient, index) => {
          const offset = index * 5;  // 5 columns per row
          placeholders.push(
            `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`,
          );
          values.push(
            campaignId,
            recipient.userId,
            recipient.email,
            RecipientStatus.PENDING,
            batchNumber,
          );
        });

        const insertSql = `
          INSERT INTO cp.campaign_recipients 
            (campaign_id, user_id, email, status, batch_number)
          VALUES ${placeholders.join(', ')}
          ON CONFLICT DO NOTHING
        `;

        const result = await this.dataSource.query(insertSql, values);
        const insertedCount = result?.rowCount || batch.length;
        totalInserted += insertedCount;

        this.logger.debug(
          `Inserted batch ${batchNumber}: ${insertedCount} recipients for campaign ${campaignId}`,
        );
      }

      this.logger.log(
        `Successfully populated ${totalInserted} recipients for campaign ${campaignId}`,
      );

      return totalInserted;
    } catch (error) {
      this.logger.error(
        `Failed to populate recipients for campaign ${campaignId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Build SQL query for audience targeting
   *
   * Supports:
   * - ALL_USERS: All users with valid emails
   * - ACTIVE_SUBSCRIBERS: Users with active subscriptions
   * - INACTIVE_USERS: Users without active subscriptions
   * - Location filtering: Case-insensitive matching on city OR location column
   *
   * @param filter - Audience filter criteria
   * @param countOnly - If true, returns COUNT query; otherwise returns full user data
   * @returns SQL query string and parameters
   *
   * @requirements 3.5, 3.6
   */
  private buildAudienceQuery(
    filter: AudienceFilterDto,
    countOnly: boolean,
  ): { sql: string; params: unknown[] } {
    const params: unknown[] = [];
    let paramIndex = 1;

    // Base SELECT clause
    const selectClause = countOnly
      ? 'SELECT COUNT(DISTINCT u.id) as count'
      : 'SELECT DISTINCT u.id, u.email, u.first_name, u.last_name';

    // Base FROM clause
    let sql = `${selectClause} FROM cp.users u`;

    // Join for ACTIVE_SUBSCRIBERS
    if (filter.targetAudience === TargetAudience.ACTIVE_SUBSCRIBERS) {
      sql += `
        INNER JOIN cp.user_subscriptions us 
          ON u.id = us.user_id AND us.status = 'active'
      `;
    }

    // WHERE clause - always require valid email
    sql += `
      WHERE u.email IS NOT NULL 
        AND TRIM(u.email) != ''
    `;

    // Add INACTIVE_USERS filter using NOT EXISTS
    if (filter.targetAudience === TargetAudience.INACTIVE_USERS) {
      sql += `
        AND NOT EXISTS (
          SELECT 1 FROM cp.user_subscriptions us 
          WHERE us.user_id = u.id AND us.status = 'active'
        )
      `;
    }

    // Add location filter (case-insensitive, matches city OR location)
    if (filter.locations && filter.locations.length > 0) {
      const normalizedLocations = filter.locations.map((loc) =>
        this.normalizeLocation(loc),
      );

      // Build location conditions
      const locationConditions: string[] = [];

      normalizedLocations.forEach((loc) => {
        locationConditions.push(`LOWER(TRIM(u.city)) = LOWER($${paramIndex})`);
        params.push(loc);
        paramIndex++;

        locationConditions.push(`LOWER(TRIM(u.location)) = LOWER($${paramIndex})`);
        params.push(loc);
        paramIndex++;
      });

      sql += ` AND (${locationConditions.join(' OR ')})`;
    }

    return { sql, params };
  }

  /**
   * Normalize a location string for consistent matching
   *
   * @param location - Raw location string
   * @returns Normalized location string (trimmed)
   */
  private normalizeLocation(location: string): string {
    return location.trim();
  }

  /**
   * Clear the location cache
   * Useful for testing or when location data is updated
   */
  clearLocationCache(): void {
    this.locationCache.clear();
    this.logger.debug('Location cache cleared');
  }
}
