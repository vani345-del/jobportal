import { BullModuleOptions } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';

export const getBullConfig = (
  configService: ConfigService,
): BullModuleOptions => ({
  redis: {
    host: configService.get('REDIS_HOST', 'localhost'),
    port: configService.get('REDIS_PORT', 6379),
    password: configService.get('REDIS_PASSWORD', '') || undefined,
    maxRetriesPerRequest: null, // Don't throw MaxRetriesPerRequestError
    enableReadyCheck: false, // Don't block on Redis connection
    lazyConnect: true, // Don't connect immediately — prevents crash on startup
    retryStrategy: (times: number) => {
      if (times > 10) return null; // Stop retrying after 10 attempts
      return Math.min(times * 1000, 10000); // Wait up to 10s between retries
    },
    reconnectOnError: () => true, // Always attempt reconnect on error
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});
