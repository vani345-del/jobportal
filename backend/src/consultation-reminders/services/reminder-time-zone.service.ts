/**
 * Reminder Time Zone Service
 *
 * Provides time zone validation, resolution, and formatting utilities
 * for the consultation reminder system.
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ConsultantAvailability } from '../../consultation/entities/consultant-availability.entity';
import { FormattedDateTime } from '../interfaces';
import { REMINDER_DEFAULTS } from '../constants';

@Injectable()
export class ReminderTimeZoneService {
  private readonly logger = new Logger(ReminderTimeZoneService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ConsultantAvailability)
    private readonly availabilityRepo: Repository<ConsultantAvailability>,
  ) {}

  /**
   * Validate if a string is a valid IANA time zone
   * @param timeZone - Time zone string to validate
   * @returns true if valid IANA time zone, false otherwise
   */
  isValidTimeZone(timeZone: string): boolean {
    if (!timeZone || typeof timeZone !== 'string') {
      return false;
    }

    const trimmed = timeZone.trim();
    if (!trimmed) {
      return false;
    }

    try {
      // Intl.DateTimeFormat will throw for invalid time zones
      const formatter = new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
      const resolved = formatter.resolvedOptions().timeZone;
      return Boolean(resolved);
    } catch {
      return false;
    }
  }

  /**
   * Normalize a time zone string, returning the canonical IANA name
   * @param timeZone - Time zone string to normalize
   * @returns Normalized IANA time zone or null if invalid
   */
  normalizeTimeZone(timeZone: string | null | undefined): string | null {
    if (!timeZone || typeof timeZone !== 'string') {
      return null;
    }

    const trimmed = timeZone.trim();
    if (!trimmed) {
      return null;
    }

    try {
      const formatter = new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
      return formatter.resolvedOptions().timeZone || null;
    } catch {
      return null;
    }
  }

  /**
   * Format a UTC date/time for display in a specific time zone
   * @param date - Date object (assumed to be in UTC)
   * @param timeZone - IANA time zone for formatting
   * @returns Formatted date/time object with both local and UTC values
   */
  formatDateTime(date: Date, timeZone: string): FormattedDateTime {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;

    try {
      // Format date as "DD MMM YYYY" (e.g., "15 Apr 2026")
      const dateFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTimeZone,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      // Format time as "hh:mm A" (e.g., "02:30 PM")
      const timeFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTimeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      // Format UTC date
      const utcDateFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      // Format UTC time
      const utcTimeFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      return {
        date: dateFormatter.format(date),
        time: timeFormatter.format(date),
        zone: safeTimeZone,
        dateUtc: utcDateFormatter.format(date),
        timeUtc: utcTimeFormatter.format(date),
      };
    } catch (error) {
      this.logger.warn(
        `Failed to format date/time for timezone ${timeZone}, falling back to UTC: ${error?.message || error}`,
      );

      // Fallback to UTC formatting
      return this.formatDateTime(date, REMINDER_DEFAULTS.DEFAULT_TIME_ZONE);
    }
  }

  /**
   * Get the student's time zone with fallback chain
   * Priority: user.time_zone → consultation.time_zone → UTC
   *
   * @param userId - Student's user ID
   * @param consultationTimeZone - Time zone from the consultation record (fallback)
   * @returns Resolved IANA time zone string
   */
  async getStudentTimeZone(
    userId: number,
    consultationTimeZone?: string | null,
  ): Promise<string> {
    // Try to get user's configured time zone
    try {
      const rows = await this.userRepo.query(
        `SELECT NULL::text as time_zone FROM cp.users WHERE id = $1 LIMIT 1`,
        [userId],
      );

      const userTimeZone = rows?.[0]?.time_zone;
      const normalized = this.normalizeTimeZone(userTimeZone);

      if (normalized) {
        return normalized;
      }
    } catch (error) {
      this.logger.warn(
        `Failed to fetch time zone for user ${userId}: ${error?.message || error}`,
      );
    }

    // Fallback to consultation time zone
    const consultationTz = this.normalizeTimeZone(consultationTimeZone);
    if (consultationTz) {
      return consultationTz;
    }

    // Final fallback to UTC
    return REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;
  }

  /**
   * Get the consultant's time zone with fallback chain
   * Priority: consultant_availability.time_zone → consultation.time_zone → UTC
   *
   * @param consultantProfileId - Consultant's profile ID
   * @param consultationTimeZone - Time zone from the consultation record (fallback)
   * @returns Resolved IANA time zone string
   */
  async getConsultantTimeZone(
    consultantProfileId: number,
    consultationTimeZone?: string | null,
  ): Promise<string> {
    // Try to get consultant's availability time zone
    try {
      const rows = await this.availabilityRepo.query(
        `SELECT time_zone FROM cp.consultant_availability 
         WHERE consultant_id = $1 AND time_zone IS NOT NULL 
         ORDER BY id DESC LIMIT 1`,
        [consultantProfileId],
      );

      const availabilityTimeZone = rows?.[0]?.time_zone;
      const normalized = this.normalizeTimeZone(availabilityTimeZone);

      if (normalized) {
        return normalized;
      }
    } catch (error) {
      this.logger.warn(
        `Failed to fetch time zone for consultant profile ${consultantProfileId}: ${error?.message || error}`,
      );
    }

    // Fallback to consultation time zone
    const consultationTz = this.normalizeTimeZone(consultationTimeZone);
    if (consultationTz) {
      return consultationTz;
    }

    // Final fallback to UTC
    return REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;
  }

  /**
   * Get the current date in a specific time zone
   * @param timeZone - IANA time zone
   * @returns Date string in YYYY-MM-DD format for the given time zone
   */
  getCurrentDateInTimeZone(timeZone: string): string {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;

    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: safeTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });

      return formatter.format(new Date());
    } catch {
      // Fallback to UTC
      return new Date().toISOString().slice(0, 10);
    }
  }

  /**
   * Get the current hour in a specific time zone
   * @param timeZone - IANA time zone
   * @returns Current hour (0-23) in the given time zone
   */
  getCurrentHourInTimeZone(timeZone: string): number {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;

    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTimeZone,
        hour: 'numeric',
        hour12: false,
      });

      const hourStr = formatter.format(new Date());
      return parseInt(hourStr, 10);
    } catch {
      // Fallback to UTC hour
      return new Date().getUTCHours();
    }
  }

  /**
   * Check if a date falls within "today" for a given time zone
   * @param date - Date to check (UTC)
   * @param timeZone - IANA time zone to use for "today" calculation
   * @returns true if the date is "today" in the given time zone
   */
  isDateTodayInTimeZone(date: Date, timeZone: string): boolean {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;

    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: safeTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });

      const dateStr = formatter.format(date);
      const todayStr = formatter.format(new Date());

      return dateStr === todayStr;
    } catch {
      // Fallback: compare UTC dates
      const dateUtc = date.toISOString().slice(0, 10);
      const todayUtc = new Date().toISOString().slice(0, 10);
      return dateUtc === todayUtc;
    }
  }

  /**
   * Get start and end of "today" in a specific time zone as UTC timestamps
   * @param timeZone - IANA time zone
   * @returns Object with startOfDay and endOfDay as Date objects (UTC)
   */
  getTodayBoundsInTimeZone(timeZone: string): {
    startOfDay: Date;
    endOfDay: Date;
  } {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;
    const todayStr = this.getCurrentDateInTimeZone(safeTimeZone);

    // Parse the date string and create start/end times in the target time zone
    // Then convert to UTC
    try {
      // Create a date at midnight in the target time zone
      // We use a workaround since JavaScript doesn't have native time zone support
      const [year, month, day] = todayStr.split('-').map(Number);

      // Get the offset for the start of day
      const startLocal = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      const endLocal = new Date(
        Date.UTC(year, month - 1, day, 23, 59, 59, 999),
      );

      // Calculate the offset by comparing formatted times
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      // Find the UTC time that corresponds to midnight in the target time zone
      // by iterating (simple approach for reliability)
      let startOfDay = new Date();
      let endOfDay = new Date();

      // Set to approximate start of day and adjust
      startOfDay.setUTCHours(0, 0, 0, 0);

      // Check if this is the right day in the target time zone
      const formattedStart = formatter.format(startOfDay);
      const targetDay = todayStr.replace(/-/g, '/');

      // Adjust by checking the formatted date
      for (let offset = -14; offset <= 14; offset++) {
        const testDate = new Date(
          startOfDay.getTime() + offset * 60 * 60 * 1000,
        );
        const formatted = formatter.format(testDate);
        if (formatted.startsWith(targetDay.slice(5))) {
          // Found approximate start, now find exact midnight
          const hourMatch = formatted.match(/(\d{2}):(\d{2})/);
          if (hourMatch) {
            const hour = parseInt(hourMatch[1], 10);
            const minute = parseInt(hourMatch[2], 10);
            startOfDay = new Date(
              testDate.getTime() - (hour * 60 + minute) * 60 * 1000,
            );
            endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000 - 1);
            break;
          }
        }
      }

      return { startOfDay, endOfDay };
    } catch (error) {
      this.logger.warn(
        `Failed to calculate day bounds for timezone ${timeZone}: ${error?.message || error}`,
      );

      // Fallback to UTC day bounds
      const now = new Date();
      const startOfDay = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          0,
          0,
          0,
          0,
        ),
      );
      const endOfDay = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      );

      return { startOfDay, endOfDay };
    }
  }

  /**
   * Format a time zone for display (e.g., "2:30 PM IST" or "2:30 PM (Asia/Kolkata)")
   * @param time - Formatted time string
   * @param timeZone - IANA time zone
   * @param includeAbbreviation - Whether to try to include time zone abbreviation
   * @returns Formatted time with time zone indicator
   */
  formatTimeWithZone(
    time: string,
    timeZone: string,
    includeAbbreviation = true,
  ): string {
    const safeTimeZone =
      this.normalizeTimeZone(timeZone) || REMINDER_DEFAULTS.DEFAULT_TIME_ZONE;

    if (includeAbbreviation) {
      try {
        // Try to get the time zone abbreviation
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: safeTimeZone,
          timeZoneName: 'short',
        });

        const parts = formatter.formatToParts(new Date());
        const tzPart = parts.find((p) => p.type === 'timeZoneName');

        if (tzPart?.value && tzPart.value !== safeTimeZone) {
          return `${time} ${tzPart.value}`;
        }
      } catch {
        // Fall through to default format
      }
    }

    return `${time} (${safeTimeZone})`;
  }
}
