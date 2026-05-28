import {
  CanActivate,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

/**
 * CampaignFeatureGuard
 *
 * Short-circuits state-changing campaign endpoints with HTTP 503
 * (`campaign_feature_disabled`) whenever the campaign feature is
 * disabled in production via env vars. Read-only endpoints (`GET`)
 * are unaffected so admins can still inspect existing state.
 *
 * Disabled when `NODE_ENV === 'production'` AND
 * `EMAIL_QUEUE_ENABLED !== 'true'`.
 *
 * This prevents requests from falling through silently into a
 * processor that has no working queue (RC1/RC6 in the
 * campaign-bulk-email-stuck-in-progress spec).
 *
 * @requirements 5.2
 */
@Injectable()
export class CampaignFeatureGuard implements CanActivate {
  private readonly logger = new Logger(CampaignFeatureGuard.name);

  canActivate(): boolean {
    const isProd = process.env.NODE_ENV === 'production';
    const queueEnabled = process.env.EMAIL_QUEUE_ENABLED === 'true';

    if (isProd && !queueEnabled) {
      this.logger.warn(
        'Rejecting state-changing campaign request: EMAIL_QUEUE_ENABLED != "true" in production',
      );
      throw new ServiceUnavailableException({
        error: 'campaign_feature_disabled',
        message:
          'Campaign feature is disabled. Set EMAIL_QUEUE_ENABLED=true to enable.',
      });
    }

    return true;
  }
}
