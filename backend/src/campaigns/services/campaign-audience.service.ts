import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AudienceFilterDto } from '../dto';
import { TargetAudience } from '../entities';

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
 * Supported location fields for granular targeting.
 *
 * `city`     -> `cp.users.city`
 * `state`    -> `cp.users.state`
 * `country`  -> `cp.users.country`
 * `location` -> legacy `cp.users.location` column (kept for compat)
 */
export type LocationField = 'city' | 'state' | 'country' | 'location';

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
 * - Fetching recipient data for batch processing
 * - Managing location data with caching
 *
 * Location targeting supports three structured filters (cities, states,
 * countries) plus a legacy `locations` array. Each array OR-combines its
 * own values, and the four sets AND together.
 *
 * Uses raw SQL via DataSource for performance over large user tables.
 *
 * @requirements 3.3, 3.4, 3.5, 3.6, 3.7, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6
 */
@Injectable()
export class CampaignAudienceService {
  private readonly logger = new Logger(CampaignAudienceService.name);

  /**
   * In-memory cache for location-field lookup data.
   * Keyed by `${field}:${search}`. Cache duration: 5 minutes.
   */
  private locationCache: Map<string, CacheEntry<LocationWithCount[]>> =
    new Map();
  private readonly CACHE_DURATION_MS = 5 * 60 * 1000;

  /**
   * Whitelist of column names safe to interpolate directly into SQL.
   * Prevents column-name injection through `field` parameter.
   */
  private readonly SAFE_FIELDS: Record<LocationField, string> = {
    city: 'city',
    state: 'state',
    country: 'country',
    location: 'location',
  };

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Estimate the number of users matching the given audience criteria.
   */
  async estimateReach(filter: AudienceFilterDto): Promise<number> {
    const { sql, params } = this.buildAudienceQuery(filter, true);

    try {
      const result = await this.dataSource.query(sql, params);
      return parseInt(result[0]?.count || '0', 10);
    } catch (error) {
      this.logger.error(
        `Failed to estimate reach: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Fetch user data for recipients matching the audience criteria.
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
      this.logger.error(
        `Failed to get recipients: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Fetch recipients with offset/limit pagination.
   */
  async getRecipientsWithPagination(options: {
    targetAudience?: TargetAudience;
    locations?: string[];
    cities?: string[];
    states?: string[];
    countries?: string[];
    offset: number;
    limit: number;
  }): Promise<RecipientInfo[]> {
    const filter: AudienceFilterDto = {
      targetAudience: options.targetAudience,
      locations: options.locations,
      cities: options.cities,
      states: options.states,
      countries: options.countries,
    };

    const { sql, params } = this.buildAudienceQuery(filter, false);
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;
    const paginatedSql = `${sql} ORDER BY u.id ASC LIMIT $${limitIdx} OFFSET $${offsetIdx}`;

    try {
      const results = await this.dataSource.query(paginatedSql, [
        ...params,
        options.limit,
        options.offset,
      ]);
      return results.map((row: any) => ({
        userId: parseInt(row.id, 10),
        email: row.email,
        firstName: row.first_name || null,
        lastName: row.last_name || null,
      }));
    } catch (error) {
      this.logger.error(
        `Failed to get recipients with pagination: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get distinct values for a single location field with user counts.
   * Used by the admin UI to power autocomplete on city / state / country.
   *
   * Only counts users that have a non-empty email so the audience figure
   * matches the eventual send-eligible audience.
   *
   * @param field   Column to aggregate on (city | state | country | location)
   * @param search  Optional case-insensitive substring filter
   * @returns       Array sorted by user count desc, then alphabetical
   */
  async getLocationField(
    field: LocationField,
    search?: string,
  ): Promise<LocationWithCount[]> {
    const safeColumn = this.SAFE_FIELDS[field];
    if (!safeColumn) {
      throw new Error(`Unsupported location field: ${field}`);
    }

    const cacheKey = `field:${field}:${(search || '').toLowerCase().trim()}`;
    const cached = this.locationCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const params: unknown[] = [];
    let sql = `
      SELECT TRIM(u.${safeColumn}) AS value, COUNT(*)::int AS user_count
      FROM cp.users u
      WHERE u.${safeColumn} IS NOT NULL
        AND TRIM(u.${safeColumn}) <> ''
        AND u.email IS NOT NULL
        AND TRIM(u.email) <> ''
    `;

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      sql += ` AND LOWER(TRIM(u.${safeColumn})) LIKE LOWER($${params.length})`;
    }

    sql += `
      GROUP BY TRIM(u.${safeColumn})
      ORDER BY user_count DESC, value ASC
      LIMIT 200
    `;

    try {
      const results = await this.dataSource.query(sql, params);
      const data: LocationWithCount[] = results.map((row: any) => ({
        location: row.value,
        userCount: parseInt(row.user_count, 10),
      }));
      this.locationCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + this.CACHE_DURATION_MS,
      });
      return data;
    } catch (error) {
      this.logger.error(
        `Failed to get ${field} list: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Legacy: get distinct locations across both `city` and `location`
   * columns. Kept so existing callers do not break. New code should use
   * `getLocationField`.
   */
  async getLocations(search?: string): Promise<LocationWithCount[]> {
    const cacheKey = `legacy:${(search || 'all').toLowerCase().trim()}`;
    const cached = this.locationCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    let sql = `
      WITH location_data AS (
        SELECT TRIM(city) as loc FROM cp.users
        WHERE city IS NOT NULL AND TRIM(city) <> ''
          AND email IS NOT NULL AND TRIM(email) <> ''
        UNION ALL
        SELECT TRIM(location) as loc FROM cp.users
        WHERE location IS NOT NULL AND TRIM(location) <> ''
          AND email IS NOT NULL AND TRIM(email) <> ''
      )
      SELECT loc as location, COUNT(*)::int as user_count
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
      LIMIT 200
    `;

    try {
      const results = await this.dataSource.query(sql, params);
      const data: LocationWithCount[] = results.map((row: any) => ({
        location: row.location,
        userCount: parseInt(row.user_count, 10),
      }));
      this.locationCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + this.CACHE_DURATION_MS,
      });
      return data;
    } catch (error) {
      this.logger.error(
        `Failed to get locations: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Build the audience SQL query.
   *
   * Filters supported:
   *   - targetAudience  (segment join / NOT EXISTS)
   *   - cities[]        AND-combined with other location filters
   *   - states[]
   *   - countries[]
   *   - locations[]     legacy: matches `city` OR `location`
   *
   * Within a single field, values OR together (so cities=["A","B"] is
   * "city = A OR city = B"). Across fields, clauses AND together so an
   * admin who narrows by both state and country gets a strict
   * intersection.
   *
   * Match is case-insensitive and trimmed on both sides.
   *
   * @param filter      Audience filter
   * @param countOnly   true for COUNT query, false for full row data
   */
  private buildAudienceQuery(
    filter: AudienceFilterDto,
    countOnly: boolean,
  ): { sql: string; params: unknown[] } {
    const params: unknown[] = [];
    let paramIndex = 1;

    const selectClause = countOnly
      ? 'SELECT COUNT(DISTINCT u.id) as count'
      : 'SELECT DISTINCT u.id, u.email, u.first_name, u.last_name';

    let sql = `${selectClause} FROM cp.users u`;

    if (filter.targetAudience === TargetAudience.ACTIVE_SUBSCRIBERS) {
      sql += `
        INNER JOIN cp.user_subscriptions us
          ON u.id = us.user_id AND us.status = 'active'
      `;
    }

    sql += `
      WHERE u.email IS NOT NULL
        AND TRIM(u.email) <> ''
    `;

    if (filter.targetAudience === TargetAudience.INACTIVE_USERS) {
      sql += `
        AND NOT EXISTS (
          SELECT 1 FROM cp.user_subscriptions us
          WHERE us.user_id = u.id AND us.status = 'active'
        )
      `;
    }

    // Helper that appends a per-field IN (...) clause, OR-ing values
    // within the field. Returns the param index pointer.
    const appendFieldClause = (
      column: 'city' | 'state' | 'country',
      values: string[] | undefined,
    ): void => {
      if (!values || values.length === 0) return;
      const ors: string[] = [];
      for (const raw of values) {
        const v = this.normalizeLocation(raw);
        if (!v) continue;
        params.push(v);
        ors.push(`LOWER(TRIM(u.${column})) = LOWER($${paramIndex})`);
        paramIndex++;
      }
      if (ors.length > 0) {
        sql += ` AND (${ors.join(' OR ')})`;
      }
    };

    appendFieldClause('city', filter.cities);
    appendFieldClause('state', filter.states);
    appendFieldClause('country', filter.countries);

    // Legacy: `locations` matches city OR the old `location` column.
    // Kept so previously-saved campaigns continue to target the same set.
    if (filter.locations && filter.locations.length > 0) {
      const ors: string[] = [];
      for (const raw of filter.locations) {
        const v = this.normalizeLocation(raw);
        if (!v) continue;
        params.push(v);
        ors.push(`LOWER(TRIM(u.city)) = LOWER($${paramIndex})`);
        paramIndex++;

        params.push(v);
        ors.push(`LOWER(TRIM(u.location)) = LOWER($${paramIndex})`);
        paramIndex++;
      }
      if (ors.length > 0) {
        sql += ` AND (${ors.join(' OR ')})`;
      }
    }

    return { sql, params };
  }

  /**
   * Normalize a location string for consistent matching.
   * Trims whitespace; returns empty string if blank.
   */
  private normalizeLocation(location: string): string {
    return String(location || '').trim();
  }

  /**
   * Clear the in-memory location cache (useful after bulk user imports
   * or in tests).
   */
  clearLocationCache(): void {
    this.locationCache.clear();
    this.logger.debug('Location cache cleared');
  }
}
