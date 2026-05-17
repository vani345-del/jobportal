import {
  BadRequestException,
  Controller,
  Get,
  InternalServerErrorException,
  Logger,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';
import { GoogleCalendarService } from './google-calendar.service';

@Controller('google-calendar')
export class GoogleCalendarController {
  private readonly logger = new Logger(GoogleCalendarController.name);

  constructor(
    private readonly googleCalendarService: GoogleCalendarService,
    private readonly usersService: UsersService,
    private readonly dataSource: DataSource,
  ) {}

  private async resolveGoogleCallbackUrl(req: any): Promise<string> {
    const configuredFromEnv = (process.env.GOOGLE_REDIRECT_URI || '').trim();
    if (configuredFromEnv) {
      return configuredFromEnv.replace(/\/$/, '');
    }

    try {
      const rows = await this.dataSource.query(
        `SELECT value FROM md.config_keys WHERE key = 'GOOGLE_REDIRECT_URI' LIMIT 1`,
      );
      const configuredFromDb = (rows?.[0]?.value || '').toString().trim();
      if (configuredFromDb) {
        return configuredFromDb.replace(/\/$/, '');
      }
    } catch {
      // Fall back to request-derived callback URL.
    }

    const forwardedProto = (
      req.headers['x-forwarded-proto'] as string | undefined
    )
      ?.split(',')[0]
      ?.trim();
    const protocol = forwardedProto || req.protocol || 'http';

    const forwardedHost = (
      req.headers['x-forwarded-host'] as string | undefined
    )
      ?.split(',')[0]
      ?.trim();
    const host = forwardedHost || req.get?.('host') || req.headers.host;

    if (!host) {
      throw new InternalServerErrorException(
        'Unable to resolve backend host for Google callback URL.',
      );
    }

    return `${protocol}://${host}/api/google-calendar/callback`;
  }

  @Get('connect-url')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  async connectUrl(@Req() req: any) {
    if (await this.googleCalendarService.isAdminMeetingMode()) {
      throw new BadRequestException(
        'Consultant Google Calendar connection is disabled. Meetings are managed by admin.',
      );
    }

    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    try {
      const callbackUrl = await this.resolveGoogleCallbackUrl(req);
      const url =
        await this.googleCalendarService.getConsultantAuthorizationUrl(
          user.id,
          callbackUrl,
        );
      return { url };
    } catch (err) {
      this.logger.error('Failed to generate Google auth URL', err);
      if (err instanceof BadRequestException) throw err;
      throw new InternalServerErrorException(
        'Could not initiate Google Calendar connection. Please try again later.',
      );
    }
  }

  @Get('connect')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  async connect(@Req() req: any, @Res() res: Response) {
    if (await this.googleCalendarService.isAdminMeetingMode()) {
      return res.status(400).json({
        message:
          'Consultant Google Calendar connection is disabled. Meetings are managed by admin.',
      });
    }

    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    try {
      const callbackUrl = await this.resolveGoogleCallbackUrl(req);
      const url =
        await this.googleCalendarService.getConsultantAuthorizationUrl(
          user.id,
          callbackUrl,
        );
      return res.redirect(url);
    } catch (err) {
      this.logger.error('Failed to generate Google auth URL', err);
      if (err instanceof BadRequestException) {
        return res.status(400).json({ message: err.message });
      }

      return res.status(500).json({
        message:
          'Could not initiate Google Calendar connection. Please try again later.',
      });
    }
  }

  @Get('admin/connect-url')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async adminConnectUrl(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    try {
      const callbackUrl = await this.resolveGoogleCallbackUrl(req);
      const url = await this.googleCalendarService.getAdminAuthorizationUrl(
        user.id,
        callbackUrl,
      );
      return { url };
    } catch (err) {
      this.logger.error('Failed to generate admin Google auth URL', err);
      if (err instanceof BadRequestException) throw err;
      throw new InternalServerErrorException(
        'Could not initiate Google Calendar connection. Please try again later.',
      );
    }
  }

  @Get('admin/connect')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async adminConnect(@Req() req: any, @Res() res: Response) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    try {
      const callbackUrl = await this.resolveGoogleCallbackUrl(req);
      const url = await this.googleCalendarService.getAdminAuthorizationUrl(
        user.id,
        callbackUrl,
      );
      return res.redirect(url);
    } catch (err) {
      this.logger.error('Failed to generate admin Google auth URL', err);
      if (err instanceof BadRequestException) {
        return res.status(400).json({ message: err.message });
      }

      return res.status(500).json({
        message:
          'Could not initiate Google Calendar connection. Please try again later.',
      });
    }
  }

  @Get('callback')
  async callback(
    @Req() req: any,
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Res() res: Response,
  ) {
    const stateValue = String(state || '');
    const [stateRole, stateIdRaw] = stateValue.includes(':')
      ? stateValue.split(':', 2)
      : ['consultant', stateValue];
    const isAdminState = stateRole === 'admin';

    let frontendUrl = (process.env.FRONTEND_URL || '').trim();

    try {
      const rows = await this.dataSource.query(
        `SELECT value FROM md.config_keys WHERE key = 'FRONTEND_URL' LIMIT 1`,
      );
      if (rows?.[0]?.value) {
        frontendUrl = rows[0].value;
      }
    } catch {
      // Use env fallback.
    }

    frontendUrl = (frontendUrl || '').trim().replace(/\/$/, '');
    if (!frontendUrl) {
      throw new InternalServerErrorException(
        'FRONTEND_URL is not configured for Google OAuth callback redirects.',
      );
    }

    const settingsUrl = isAdminState
      ? `${frontendUrl}/admin/dashboard`
      : `${frontendUrl}/consultant/profile/settings`;

    if (error) {
      this.logger.warn(
        `Google OAuth denied/error for state=${state}: ${error}`,
      );
      return res.redirect(
        `${settingsUrl}?google_calendar=error&reason=${encodeURIComponent(error)}`,
      );
    }

    if (!code || !state) {
      return res.redirect(
        `${settingsUrl}?google_calendar=error&reason=missing_params`,
      );
    }

    const userIdFromState = Number.parseInt(stateIdRaw || '', 10);
    if (Number.isNaN(userIdFromState)) {
      return res.redirect(
        `${settingsUrl}?google_calendar=error&reason=invalid_state`,
      );
    }

    try {
      const callbackUrl = await this.resolveGoogleCallbackUrl(req);
      if (isAdminState) {
        await this.googleCalendarService.handleAdminOAuthCallback(
          code,
          userIdFromState,
          callbackUrl,
        );
      } else {
        await this.googleCalendarService.handleOAuthCallback(
          code,
          userIdFromState,
          callbackUrl,
        );
      }
      return res.redirect(`${settingsUrl}?google_calendar=connected`);
    } catch (err: any) {
      this.logger.error(
        `Failed to complete Google OAuth for role=${stateRole} user_id=${userIdFromState}`,
        err,
      );
      return res.redirect(
        `${settingsUrl}?google_calendar=error&reason=${encodeURIComponent(
          err?.message || 'unknown',
        )}`,
      );
    }
  }

  @Get('status')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  async status(@Req() req: any) {
    if (await this.googleCalendarService.isAdminMeetingMode()) {
      return {
        connected: false,
        disabled: true,
        message:
          'Consultant Google Calendar connection is disabled. Meetings are managed by admin.',
      };
    }

    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    const connected = await this.googleCalendarService.isGoogleConnected(
      user.id,
    );
    return { connected };
  }

  @Post('disconnect')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  async disconnect(@Req() req: any) {
    if (await this.googleCalendarService.isAdminMeetingMode()) {
      throw new BadRequestException(
        'Consultant Google Calendar connection is disabled. Meetings are managed by admin.',
      );
    }

    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    await this.googleCalendarService.disconnectGoogleCalendar(user.id);
    return {
      success: true,
      message: 'Google Calendar disconnected successfully.',
    };
  }

  @Get('admin/status')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async adminStatus() {
    const details =
      await this.googleCalendarService.getAdminConnectionStatusDetails();
    return { ...details, mode: 'admin' };
  }

  @Post('admin/disconnect')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async adminDisconnect() {
    await this.googleCalendarService.disconnectAdminGoogleCalendar();
    return {
      success: true,
      message: 'Admin Google Calendar disconnected successfully.',
    };
  }
}
