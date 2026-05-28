/**
 * Campaign Health Check Controller
 *
 * Provides health check endpoint for monitoring campaign system status.
 * Checks database connection, Redis connection, and queue health.
 *
 * @requirements 17.4
 */

import { Controller, Get, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Campaign } from './entities';
import { CAMPAIGN_QUEUE_NAME } from './constants/campaign.constants';

/**
 * Health check status for individual components
 */
interface ComponentHealth {
  status: 'up' | 'down';
  message?: string;
  latency?: number;
}

/**
 * Overall health check result
 */
interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded';
  checks: {
    database: ComponentHealth;
    redis: ComponentHealth;
    queue: ComponentHealth;
  };
  webhookSigningKeyConfigured: boolean;
  queueDepth: {
    waiting: number;
    active: number;
    delayed: number;
    failed: number;
  } | null;
  timestamp: string;
}

@Controller('health')
export class CampaignHealthController {
  private readonly logger = new Logger(CampaignHealthController.name);

  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    @Optional()
    @InjectQueue(CAMPAIGN_QUEUE_NAME)
    private readonly campaignQueue: Queue | undefined,
  ) {}

  /**
   * Campaign system health check
   *
   * GET /health/campaigns
   *
   * Checks:
   * - Database connection (via TypeORM)
   * - Redis connection (via Bull queue)
   * - Queue health (job counts and status)
   *
   * @returns Health check result with component statuses
   *
   * @requirements 17.4
   */
  @Get('campaigns')
  async campaignHealth(): Promise<HealthCheckResult> {
    const checks = {
      database: await this.checkDatabaseConnection(),
      redis: await this.checkRedisConnection(),
      queue: await this.checkQueueHealth(),
    };

    // Determine overall status
    const allUp = Object.values(checks).every((c) => c.status === 'up');
    const allDown = Object.values(checks).every((c) => c.status === 'down');

    let status: 'healthy' | 'unhealthy' | 'degraded';
    if (allUp) {
      status = 'healthy';
    } else if (allDown) {
      status = 'unhealthy';
    } else {
      status = 'degraded';
    }

    // Pull live queue depth so operators can see backed-up jobs without
    // SSHing into Redis. Returns null when the queue is not configured.
    let queueDepth: HealthCheckResult['queueDepth'] = null;
    if (this.campaignQueue) {
      try {
        const counts = await this.campaignQueue.getJobCounts();
        queueDepth = {
          waiting: Number(counts.waiting ?? 0),
          active: Number(counts.active ?? 0),
          delayed: Number(counts.delayed ?? 0),
          failed: Number(counts.failed ?? 0),
        };
      } catch (err) {
        this.logger.warn(
          `Unable to read queue depth: ${(err as Error).message}`,
        );
      }
    }

    return {
      status,
      checks,
      webhookSigningKeyConfigured: Boolean(
        process.env.SENDGRID_WEBHOOK_SIGNING_KEY,
      ),
      queueDepth,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Check database connection by executing a simple query
   */
  private async checkDatabaseConnection(): Promise<ComponentHealth> {
    const startTime = Date.now();

    try {
      // Execute a simple count query to verify database connection
      await this.campaignRepo.count();

      return {
        status: 'up',
        latency: Date.now() - startTime,
      };
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Database health check failed: ${err.message}`);

      return {
        status: 'down',
        message: err.message,
        latency: Date.now() - startTime,
      };
    }
  }

  /**
   * Check Redis connection via Bull queue client
   */
  private async checkRedisConnection(): Promise<ComponentHealth> {
    const startTime = Date.now();

    // If queue is not configured, report as down but not an error
    if (!this.campaignQueue) {
      return {
        status: 'down',
        message: 'Campaign queue not configured (EMAIL_QUEUE_ENABLED=false)',
        latency: Date.now() - startTime,
      };
    }

    try {
      // Get the Redis client from the queue and ping it
      const client = await this.campaignQueue.client;

      if (!client) {
        return {
          status: 'down',
          message: 'Redis client not available',
          latency: Date.now() - startTime,
        };
      }

      // Check if client is ready
      const isReady = client.status === 'ready';

      if (isReady) {
        return {
          status: 'up',
          latency: Date.now() - startTime,
        };
      } else {
        return {
          status: 'down',
          message: `Redis client status: ${client.status}`,
          latency: Date.now() - startTime,
        };
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Redis health check failed: ${err.message}`);

      return {
        status: 'down',
        message: err.message,
        latency: Date.now() - startTime,
      };
    }
  }

  /**
   * Check queue health by getting job counts
   */
  private async checkQueueHealth(): Promise<ComponentHealth> {
    const startTime = Date.now();

    // If queue is not configured, report as down but not an error
    if (!this.campaignQueue) {
      return {
        status: 'down',
        message: 'Campaign queue not configured (EMAIL_QUEUE_ENABLED=false)',
        latency: Date.now() - startTime,
      };
    }

    try {
      // Get job counts to verify queue is operational
      const jobCounts = await this.campaignQueue.getJobCounts();

      return {
        status: 'up',
        message: `waiting: ${jobCounts.waiting}, active: ${jobCounts.active}, completed: ${jobCounts.completed}, failed: ${jobCounts.failed}`,
        latency: Date.now() - startTime,
      };
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Queue health check failed: ${err.message}`);

      return {
        status: 'down',
        message: err.message,
        latency: Date.now() - startTime,
      };
    }
  }
}
