import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { google, calendar_v3 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export interface GoogleMeetResult {
  meetLink: string;
  calendarEventId: string;
}

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);

  constructor(private readonly dataSource: DataSource) {}

  private async getConfigValue(key: string): Promise<string | null> {
    const env = process.env[key];
    if (env) return env;

    const rows = await this.dataSource.query(
      `SELECT value FROM md.config_keys WHERE key = $1 LIMIT 1`,
      [key],
    );

    return rows?.[0]?.value ?? null;
  }

  private async getOAuthCredentials(): Promise<{
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }> {
    const [clientId, clientSecret, redirectUri] = await Promise.all([
      this.getConfigValue('GOOGLE_CLIENT_ID'),
      this.getConfigValue('GOOGLE_CLIENT_SECRET'),
      this.getConfigValue('GOOGLE_REDIRECT_URI'),
    ]);

    if (!clientId || !clientSecret || !redirectUri) {
      const missing: string[] = [];
      if (!clientId) missing.push('GOOGLE_CLIENT_ID');
      if (!clientSecret) missing.push('GOOGLE_CLIENT_SECRET');
      if (!redirectUri) missing.push('GOOGLE_REDIRECT_URI');

      throw new BadRequestException(
        `Google OAuth is not configured. Missing: ${missing.join(', ')}`,
      );
    }

    return { clientId, clientSecret, redirectUri };
  }

  private async getOAuthCredentialsWithOverride(redirectUriOverride?: string): Promise<{
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }> {
    const [clientId, clientSecret, configuredRedirectUri] = await Promise.all([
      this.getConfigValue('GOOGLE_CLIENT_ID'),
      this.getConfigValue('GOOGLE_CLIENT_SECRET'),
      redirectUriOverride ? Promise.resolve(null) : this.getConfigValue('GOOGLE_REDIRECT_URI'),
    ]);

    const redirectUri = redirectUriOverride || configuredRedirectUri;

    if (!clientId || !clientSecret || !redirectUri) {
      const missing: string[] = [];
      if (!clientId) missing.push('GOOGLE_CLIENT_ID');
      if (!clientSecret) missing.push('GOOGLE_CLIENT_SECRET');
      if (!redirectUri) missing.push('GOOGLE_REDIRECT_URI');

      throw new BadRequestException(
        `Google OAuth is not configured. Missing: ${missing.join(', ')}`,
      );
    }

    return { clientId, clientSecret, redirectUri };
  }

  private async buildOAuthClient(redirectUriOverride?: string): Promise<OAuth2Client> {
    const { clientId, clientSecret, redirectUri } = redirectUriOverride
      ? await this.getOAuthCredentialsWithOverride(redirectUriOverride)
      : await this.getOAuthCredentials();
    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  private async ensureConsultantProfile(consultantUserId: number): Promise<number> {
    const existing = await this.dataSource.query(
      `SELECT id FROM cp.consultant_profiles WHERE consultant_id = $1 LIMIT 1`,
      [consultantUserId],
    );

    if (existing.length > 0) {
      return Number(existing[0].id);
    }

    const inserted = await this.dataSource.query(
      `
      INSERT INTO cp.consultant_profiles (
        consultant_id,
        about_me,
        carrer_journey,
        journey_through_resume,
        is_available,
        created_on,
        updated_on
      )
      VALUES ($1, NULL, NULL, false, false, NOW(), NOW())
      RETURNING id
      `,
      [consultantUserId],
    );

    return Number(inserted[0].id);
  }

  async getAuthorizationUrl(
    consultantUserId: number,
    redirectUriOverride?: string,
  ): Promise<string> {
    await this.ensureConsultantProfile(consultantUserId);

    const oauth2Client = await this.buildOAuthClient(redirectUriOverride);
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar',
      ],
      prompt: 'consent',
      state: String(consultantUserId),
    });
  }

  async handleOAuthCallback(
    code: string,
    consultantUserId: number,
    redirectUriOverride?: string,
  ): Promise<void> {
    const oauth2Client = await this.buildOAuthClient(redirectUriOverride);

    let tokens: any;
    try {
      const result = await oauth2Client.getToken(code);
      tokens = result.tokens;
    } catch (err) {
      this.logger.error('Failed to exchange Google OAuth code', err);
      throw new BadRequestException(
        'Failed to exchange authorization code with Google. Please try connecting again.',
      );
    }

    if (!tokens.refresh_token) {
      throw new BadRequestException(
        'Google did not return a refresh token. Revoke prior access and connect again.',
      );
    }

    await this.ensureConsultantProfile(consultantUserId);

    await this.dataSource.query(
      `
      UPDATE cp.consultant_profiles
      SET google_refresh_token = $2, updated_on = NOW()
      WHERE consultant_id = $1
      `,
      [consultantUserId, tokens.refresh_token],
    );
  }

  async disconnectGoogleCalendar(consultantUserId: number): Promise<void> {
    const rows = await this.dataSource.query(
      `
      SELECT google_refresh_token
      FROM cp.consultant_profiles
      WHERE consultant_id = $1
      LIMIT 1
      `,
      [consultantUserId],
    );

    if (!rows.length) {
      await this.ensureConsultantProfile(consultantUserId);
      return;
    }

    const refreshToken = rows[0].google_refresh_token;

    if (refreshToken) {
      try {
        const oauth2Client = await this.buildOAuthClient();
        await oauth2Client.revokeToken(refreshToken);
      } catch (err: any) {
        this.logger.warn(
          `Could not revoke token for consultant user_id=${consultantUserId}: ${err?.message}`,
        );
      }
    }

    await this.dataSource.query(
      `
      UPDATE cp.consultant_profiles
      SET google_refresh_token = NULL, updated_on = NOW()
      WHERE consultant_id = $1
      `,
      [consultantUserId],
    );
  }

  async isGoogleConnected(consultantUserId: number): Promise<boolean> {
    const rows = await this.dataSource.query(
      `
      SELECT google_refresh_token
      FROM cp.consultant_profiles
      WHERE consultant_id = $1
      LIMIT 1
      `,
      [consultantUserId],
    );

    return Boolean(rows?.[0]?.google_refresh_token);
  }

  async createMeetingForBooking(params: {
    consultantUserId: number;
    bookingId: number;
    title: string;
    description: string;
    scheduledAt: Date;
    durationMin: number;
    attendeeEmails: string[];
    timeZone?: string;
  }): Promise<GoogleMeetResult | null> {
    const rows = await this.dataSource.query(
      `
      SELECT google_refresh_token
      FROM cp.consultant_profiles
      WHERE consultant_id = $1
      LIMIT 1
      `,
      [params.consultantUserId],
    );

    const refreshToken = rows?.[0]?.google_refresh_token;
    if (!refreshToken) {
      return null;
    }

    const oauth2Client = await this.buildOAuthClient();
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const calendar: calendar_v3.Calendar = google.calendar({
      version: 'v3',
      auth: oauth2Client,
    });

    const startTime = new Date(params.scheduledAt);
    const endTime = new Date(startTime.getTime() + params.durationMin * 60 * 1000);

    const event: calendar_v3.Schema$Event = {
      summary: params.title,
      description: params.description,
      start: {
        dateTime: startTime.toISOString(),
        timeZone: params.timeZone || 'UTC',
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: params.timeZone || 'UTC',
      },
      attendees: params.attendeeEmails.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: `careerpanda-booking-${params.bookingId}-${Date.now()}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 },
          { method: 'popup', minutes: 30 },
        ],
      },
    };

    try {
      const response = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: event,
        conferenceDataVersion: 1,
        sendUpdates: 'all',
      });

      const createdEvent = response.data;
      const meetLink =
        createdEvent.hangoutLink || createdEvent.conferenceData?.entryPoints?.[0]?.uri;

      if (!meetLink) {
        return null;
      }

      return {
        meetLink,
        calendarEventId: createdEvent.id || '',
      };
    } catch (err: any) {
      this.logger.error(`Failed to create Google Calendar event: ${err?.message}`);
      if (err?.code === 401 || err?.status === 401) {
        await this.dataSource.query(
          `
          UPDATE cp.consultant_profiles
          SET google_refresh_token = NULL, updated_on = NOW()
          WHERE consultant_id = $1
          `,
          [params.consultantUserId],
        );
      }
      return null;
    }
  }
}
