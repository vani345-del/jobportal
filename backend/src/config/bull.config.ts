import { BullModuleOptions } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';

export const getBullConfig = (
  configService: ConfigService,
): BullModuleOptions => ({
  redis: {
    host: configService.get('REDIS_HOST', 'localhost'),
    port: configService.get('REDIS_PORT', 6379),
    password: configService.get('REDIS_PASSWORD', '') || undefined,
    maxRetriesPerRequest: null,    // Don't throw MaxRetriesPerRequestError
    enableReadyCheck: false,       // Don't block on Redis connection
    lazyConnect: true,             // Don't connect until first use
    retryStrategy: (times: number) => {
      if (times > 3) return null;  // Stop retrying after 3 attempts — don't crash
      return Math.min(times * 500, 3000);
    },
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
