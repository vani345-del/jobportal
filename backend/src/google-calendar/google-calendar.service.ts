import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { google, calendar_v3 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

type MeetingMode = 'admin' | 'consultant';

export interface GoogleMeetResult {
  meetLink: string;
  calendarEventId: string;
}

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  private static readonly ADMIN_REFRESH_TOKEN_KEY =
    'CONSULTATION_ADMIN_GOOGLE_REFRESH_TOKEN';
  private static readonly MEETING_MODE_KEY = 'CONSULTATION_MEETING_MODE';
  private static readonly ADMIN_ATTENDEE_EMAIL_KEY =
    'CONSULTATION_ADMIN_ATTENDEE_EMAIL';
  private static readonly ADMIN_TOKEN_STATUS_KEY =
    'CONSULTATION_ADMIN_GOOGLE_TOKEN_STATUS';
  private static readonly ADMIN_TOKEN_LAST_ERROR_KEY =
    'CONSULTATION_ADMIN_GOOGLE_TOKEN_LAST_ERROR';
  private static readonly ADMIN_TOKEN_LAST_ERROR_AT_KEY =
    'CONSULTATION_ADMIN_GOOGLE_TOKEN_LAST_ERROR_AT';

  constructor(private readonly dataSource: DataSource) {}

  private async markAdminTokenState(
    state: 'connected' | 'invalid' | 'disconnected' | 'missing',
    errorMessage?: string | null,
  ): Promise<void> {
    const normalizedError = (errorMessage || '').trim() || null;
    const updates: Promise<void>[] = [
      this.setConfigValue(
        GoogleCalendarService.ADMIN_TOKEN_STATUS_KEY,
        state,
        'Admin Google Calendar token status for consultation meeting link generation.',
      ),
    ];

    if (normalizedError) {
      updates.push(
        this.setConfigValue(
          GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_KEY,
          normalizedError.slice(0, 1000),
          'Last admin Google Calendar token failure message.',
        ),
      );
      updates.push(
        this.setConfigValue(
          GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_AT_KEY,
          new Date().toISOString(),
          'Timestamp of last admin Google Calendar token failure.',
        ),
      );
    } else {
      updates.push(
        this.setConfigValue(
          GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_KEY,
          null,
        ),
      );
      updates.push(
        this.setConfigValue(
          GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_AT_KEY,
          null,
        ),
      );
    }

    await Promise.all(updates);
  }

  async getAdminConnectionStatusDetails(): Promise<{
    connected: boolean;
    state: 'connected' | 'invalid' | 'disconnected' | 'missing';
    needsReconnect: boolean;
    lastError: string | null;
    lastErrorAt: string | null;
  }> {
    const connected = Boolean(await this.getAdminRefreshToken());
    const rawState = String(
      (await this.getConfigValue(
        GoogleCalendarService.ADMIN_TOKEN_STATUS_KEY,
      )) || (connected ? 'connected' : 'missing'),
    )
      .trim()
      .toLowerCase();

    const state: 'connected' | 'invalid' | 'disconnected' | 'missing' =
      rawState === 'invalid' ||
      rawState === 'disconnected' ||
      rawState === 'missing'
        ? rawState
        : connected
          ? 'connected'
          : 'missing';

    const lastError = await this.getConfigValue(
      GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_KEY,
    );
    const lastErrorAt = await this.getConfigValue(
      GoogleCalendarService.ADMIN_TOKEN_LAST_ERROR_AT_KEY,
    );

    return {
      connected,
      state,
      needsReconnect: state === 'invalid' || state === 'missing',
      lastError,
      lastErrorAt,
    };
  }

  private isInvalidRefreshTokenError(err: any): boolean {
    const status = Number(
      err?.status ?? err?.code ?? err?.response?.status ?? 0,
    );
    const apiError = String(err?.response?.data?.error || '')
      .trim()
      .toLowerCase();
    const message = String(err?.message || '').toLowerCase();

    return (
      status === 401 ||
      apiError === 'invalid_grant' ||
      message.includes('invalid_grant') ||
      message.includes('token has been expired or revoked')
    );
  }

  private async clearRefreshTokenForSource(
    source: 'admin' | 'consultant',
    consultantUserId: number,
    reason?: string,
  ): Promise<void> {
    if (source === 'admin') {
      await this.setAdminRefreshToken(null);
      await this.markAdminTokenState('invalid', reason || 'invalid_grant');
      return;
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

  private async getConfigValue(key: string): Promise<string | null> {
    const env = process.env[key];
    if (env) return env;

    const rows = await this.dataSource.query(
      `SELECT value FROM md.config_keys WHERE key = $1 LIMIT 1`,
      [key],
    );

    return rows?.[0]?.value ?? null;
  }

  private async setConfigValue(
    key: string,
    value: string | null,
    description?: string,
  ): Promise<void> {
    if (value === null) {
      await this.dataSource.query(`DELETE FROM md.config_keys WHERE key = $1`, [
        key,
      ]);
      return;
    }

    await this.dataSource.query(
      `
      INSERT INTO md.config_keys (key, value, description, created_on, updated_on)
      VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT (key)
      DO UPDATE SET value = EXCLUDED.value, updated_on = NOW(), description = COALESCE(EXCLUDED.description, md.config_keys.description)
      `,
      [key, value, description ?? null],
    );
  }

  private async getMeetingMode(): Promise<MeetingMode> {
    const configured = (
      (await this.getConfigValue(GoogleCalendarService.MEETING_MODE_KEY)) ||
      'admin'
    )
      .trim()
      .toLowerCase();

    return configured === 'admin' ? 'admin' : 'consultant';
  }

  async isAdminMeetingMode(): Promise<boolean> {
    return (await this.getMeetingMode()) === 'admin';
  }

  private normalizeEmail(email: string | null | undefined): string | null {
    const normalized = (email || '').trim().toLowerCase();
    return normalized || null;
  }

  async getAdminAttendeeEmail(): Promise<string | null> {
    return this.normalizeEmail(
      await this.getConfigValue(GoogleCalendarService.ADMIN_ATTENDEE_EMAIL_KEY),
    );
  }

  private async getAdminRefreshToken(): Promise<string | null> {
    const token = await this.getConfigValue(
      GoogleCalendarService.ADMIN_REFRESH_TOKEN_KEY,
    );
    return token?.trim() || null;
  }

  private async setAdminRefreshToken(token: string | null): Promise<void> {
    await this.setConfigValue(
      GoogleCalendarService.ADMIN_REFRESH_TOKEN_KEY,
      token,
      'Google OAuth refresh token used for admin-owned consultation meeting creation.',
    );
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

  private async getOAuthCredentialsWithOverride(
    redirectUriOverride?: string,
  ): Promise<{
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }> {
    const [clientId, clientSecret, configuredRedirectUri] = await Promise.all([
      this.getConfigValue('GOOGLE_CLIENT_ID'),
      this.getConfigValue('GOOGLE_CLIENT_SECRET'),
      redirectUriOverride
        ? Promise.resolve(null)
        : this.getConfigValue('GOOGLE_REDIRECT_URI'),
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

  private async buildOAuthClient(
    redirectUriOverride?: string,
  ): Promise<OAuth2Client> {
    const { clientId, clientSecret, redirectUri } = redirectUriOverride
      ? await this.getOAuthCredentialsWithOverride(redirectUriOverride)
      : await this.getOAuthCredentials();
    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  private async ensureConsultantProfile(
    consultantUserId: number,
  ): Promise<number> {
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
      VALUES ($1, NULL, NULL, false, true, NOW(), NOW())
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

  async getConsultantAuthorizationUrl(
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
      state: `consultant:${consultantUserId}`,
    });
  }

  async getAdminAuthorizationUrl(
    adminUserId: number,
    redirectUriOverride?: string,
  ): Promise<string> {
    const oauth2Client = await this.buildOAuthClient(redirectUriOverride);
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: [
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar',
      ],
      prompt: 'consent',
      state: `admin:${adminUserId}`,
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

  async handleAdminOAuthCallback(
    code: string,
    _adminUserId: number,
    redirectUriOverride?: string,
  ): Promise<void> {
    const oauth2Client = await this.buildOAuthClient(redirectUriOverride);

    let tokens: any;
    try {
      const result = await oauth2Client.getToken(code);
      tokens = result.tokens;
    } catch (err) {
      this.logger.error('Failed to exchange admin Google OAuth code', err);
      throw new BadRequestException(
        'Failed to exchange authorization code with Google. Please try connecting again.',
      );
    }

    if (!tokens.refresh_token) {
      throw new BadRequestException(
        'Google did not return a refresh token. Revoke prior access and connect again.',
      );
    }

    await this.setAdminRefreshToken(tokens.refresh_token);
    await this.markAdminTokenState('connected');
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

  async disconnectAdminGoogleCalendar(): Promise<void> {
    const refreshToken = await this.getAdminRefreshToken();

    if (refreshToken) {
      try {
        const oauth2Client = await this.buildOAuthClient();
        await oauth2Client.revokeToken(refreshToken);
      } catch (err: any) {
        this.logger.warn(
          `Could not revoke admin Google token: ${err?.message}`,
        );
      }
    }

    await this.setAdminRefreshToken(null);
    await this.markAdminTokenState('disconnected');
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

  async isAdminGoogleConnected(): Promise<boolean> {
    return Boolean(await this.getAdminRefreshToken());
  }

  private async getConsultantRefreshToken(
    consultantUserId: number,
  ): Promise<string | null> {
    const rows = await this.dataSource.query(
      `
      SELECT google_refresh_token
      FROM cp.consultant_profiles
      WHERE consultant_id = $1
      LIMIT 1
      `,
      [consultantUserId],
    );

    return rows?.[0]?.google_refresh_token || null;
  }

  private async createMeetingWithRefreshToken(
    refreshToken: string,
    params: {
      bookingId: number;
      title: string;
      description: string;
      scheduledAt: Date;
      durationMin: number;
      attendeeEmails: string[];
      timeZone?: string;
    },
  ): Promise<GoogleMeetResult | null> {
    const oauth2Client = await this.buildOAuthClient();
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const calendar: calendar_v3.Calendar = google.calendar({
      version: 'v3',
      auth: oauth2Client,
    });

    const startTime = new Date(params.scheduledAt);
    const endTime = new Date(
      startTime.getTime() + params.durationMin * 60 * 1000,
    );
    const normalizedAttendees = Array.from(
      new Set(
        params.attendeeEmails
          .map((email) => this.normalizeEmail(email))
          .filter((email): email is string => Boolean(email)),
      ),
    );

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
      attendees: normalizedAttendees.map((email) => ({ email })),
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

    const response = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: event,
      conferenceDataVersion: 1,
      sendUpdates: 'all',
    });

    const createdEvent = response.data;
    const meetLink =
      createdEvent.hangoutLink ||
      createdEvent.conferenceData?.entryPoints?.[0]?.uri;

    if (!meetLink) {
      return null;
    }

    return {
      meetLink,
      calendarEventId: createdEvent.id || '',
    };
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
    const meetingMode = await this.getMeetingMode();

    const adminRefreshToken = await this.getAdminRefreshToken();
    const consultantRefreshToken = await this.getConsultantRefreshToken(
      params.consultantUserId,
    );
    const adminAttendeeEmail = await this.getAdminAttendeeEmail();
    const attendeeEmails = [...params.attendeeEmails];

    if (adminAttendeeEmail) {
      attendeeEmails.push(adminAttendeeEmail);
    }

    const tokenAttempts: Array<{
      source: 'admin' | 'consultant';
      token: string | null;
    }> =
      meetingMode === 'admin'
        ? [{ source: 'admin', token: adminRefreshToken }]
        : [
            { source: 'consultant', token: consultantRefreshToken },
            { source: 'admin', token: adminRefreshToken },
          ];

    if (meetingMode === 'admin' && !adminRefreshToken) {
      this.logger.warn(
        `Admin meeting mode is enabled but admin Google token is missing for booking #${params.bookingId}.`,
      );
      await this.markAdminTokenState(
        'missing',
        'Admin Google token is missing. Please reconnect.',
      );
    }

    for (const attempt of tokenAttempts) {
      if (!attempt.token) {
        continue;
      }

      try {
        return await this.createMeetingWithRefreshToken(attempt.token, {
          ...params,
          attendeeEmails,
        });
      } catch (err: any) {
        this.logger.error(
          `Failed to create ${attempt.source}-owned Google Calendar event for booking #${params.bookingId}: ${err?.message}`,
        );

        if (this.isInvalidRefreshTokenError(err)) {
          await this.clearRefreshTokenForSource(
            attempt.source,
            params.consultantUserId,
            err?.message,
          );
          this.logger.warn(
            `${attempt.source} Google refresh token became invalid while creating booking #${params.bookingId}; token cleared and re-auth is required.`,
          );
        }
      }
    }

    this.logger.warn(
      `No Google Meet link could be generated for booking #${params.bookingId}. meetingMode=${meetingMode}, adminToken=${Boolean(adminRefreshToken)}, consultantToken=${Boolean(consultantRefreshToken)}.`,
    );
    return null;
  }

  private async updateMeetingWithRefreshToken(
    refreshToken: string,
    params: {
      eventId: string;
      scheduledAt: Date;
      durationMin: number;
      timeZone?: string;
    },
  ): Promise<void> {
    const oauth2Client = await this.buildOAuthClient();
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const calendar: calendar_v3.Calendar = google.calendar({
      version: 'v3',
      auth: oauth2Client,
    });

    const startTime = new Date(params.scheduledAt);
    const endTime = new Date(
      startTime.getTime() + params.durationMin * 60 * 1000,
    );
    const timeZone = params.timeZone || 'UTC';

    await calendar.events.patch({
      calendarId: 'primary',
      eventId: params.eventId,
      requestBody: {
        start: { dateTime: startTime.toISOString(), timeZone },
        end: { dateTime: endTime.toISOString(), timeZone },
      },
      sendUpdates: 'all',
    });
  }

  private async deleteMeetingWithRefreshToken(
    refreshToken: string,
    eventId: string,
  ): Promise<void> {
    const oauth2Client = await this.buildOAuthClient();
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const calendar: calendar_v3.Calendar = google.calendar({
      version: 'v3',
      auth: oauth2Client,
    });

    await calendar.events.delete({
      calendarId: 'primary',
      eventId,
      sendUpdates: 'all',
    });
  }

  async updateCalendarEventForBooking(params: {
    consultantUserId: number;
    eventId: string;
    scheduledAt: Date;
    durationMin: number;
    timeZone?: string;
  }): Promise<void> {
    const adminRefreshToken = await this.getAdminRefreshToken();
    const consultantRefreshToken = await this.getConsultantRefreshToken(
      params.consultantUserId,
    );
    const meetingMode = await this.getMeetingMode();

    const tokenAttempts: Array<{
      source: 'admin' | 'consultant';
      token: string | null;
    }> =
      meetingMode === 'admin'
        ? [{ source: 'admin', token: adminRefreshToken }]
        : [
            { source: 'consultant', token: consultantRefreshToken },
            { source: 'admin', token: adminRefreshToken },
          ];

    for (const attempt of tokenAttempts) {
      if (!attempt.token) {
        continue;
      }

      try {
        await this.updateMeetingWithRefreshToken(attempt.token, params);
        this.logger.debug(
          `Google Calendar event ${params.eventId} updated via ${attempt.source} token.`,
        );
        return;
      } catch (err: any) {
        this.logger.error(
          `Failed to update Google Calendar event ${params.eventId} via ${attempt.source} token: ${err?.message}`,
        );

        if (this.isInvalidRefreshTokenError(err)) {
          await this.clearRefreshTokenForSource(
            attempt.source,
            params.consultantUserId,
            err?.message,
          );
          this.logger.warn(
            `${attempt.source} Google refresh token became invalid while updating event ${params.eventId}; token cleared and re-auth is required.`,
          );
        }
      }
    }

    this.logger.warn(
      `Could not update Google Calendar event ${params.eventId}. No valid token available.`,
    );
  }

  async deleteCalendarEventForBooking(params: {
    consultantUserId: number;
    eventId: string;
  }): Promise<void> {
    const adminRefreshToken = await this.getAdminRefreshToken();
    const consultantRefreshToken = await this.getConsultantRefreshToken(
      params.consultantUserId,
    );
    const meetingMode = await this.getMeetingMode();

    const tokenAttempts: Array<{
      source: 'admin' | 'consultant';
      token: string | null;
    }> =
      meetingMode === 'admin'
        ? [{ source: 'admin', token: adminRefreshToken }]
        : [
            { source: 'consultant', token: consultantRefreshToken },
            { source: 'admin', token: adminRefreshToken },
          ];

    for (const attempt of tokenAttempts) {
      if (!attempt.token) {
        continue;
      }

      try {
        await this.deleteMeetingWithRefreshToken(attempt.token, params.eventId);
        this.logger.debug(
          `Google Calendar event ${params.eventId} deleted via ${attempt.source} token.`,
        );
        return;
      } catch (err: any) {
        // 410 Gone means event was already deleted — treat as success
        if (err?.code === 410 || err?.status === 410) {
          this.logger.debug(
            `Google Calendar event ${params.eventId} was already deleted (410).`,
          );
          return;
        }

        this.logger.error(
          `Failed to delete Google Calendar event ${params.eventId} via ${attempt.source} token: ${err?.message}`,
        );

        if (this.isInvalidRefreshTokenError(err)) {
          await this.clearRefreshTokenForSource(
            attempt.source,
            params.consultantUserId,
            err?.message,
          );
          this.logger.warn(
            `${attempt.source} Google refresh token became invalid while deleting event ${params.eventId}; token cleared and re-auth is required.`,
          );
        }
      }
    }

    this.logger.warn(
      `Could not delete Google Calendar event ${params.eventId}. No valid token available.`,
    );
  }
}
