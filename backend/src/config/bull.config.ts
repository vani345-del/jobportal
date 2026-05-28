import { BullModuleOptions } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { URL } from 'url';
import IORedis, { Redis, RedisOptions } from 'ioredis';

const logger = new Logger('BullConfig');

export interface ResolvedRedis {
  host: string;
  port: number;
  password?: string;
  username?: string;
  tls?: { rejectUnauthorized: boolean } | undefined;
  /** `host:port` only — never includes password. Safe to log. */
  maskedHost: string;
}

/**
 * Resolve Redis connection options from environment.
 *
 * Order:
 *   1. Discrete `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` (back-compat).
 *   2. Single `REDIS_URL` connection string (Railway / Heroku format).
 *   3. Otherwise `null` so the caller can fail fast or fall back.
 *
 * The host is NEVER `localhost` unless explicitly configured. This is the
 * fix for RC1 in the campaign-bulk-email-stuck-in-progress spec.
 */
export function resolveRedisConnection(
  cfg: ConfigService,
): ResolvedRedis | null {
  // 1) Discrete vars take precedence (back-compat).
  const host = cfg.get<string>('REDIS_HOST');
  if (host) {
    const portRaw = cfg.get<string | number>('REDIS_PORT');
    const port = Number(portRaw ?? 6379);
    const password = cfg.get<string>('REDIS_PASSWORD') || undefined;
    return {
      host,
      port,
      password,
      maskedHost: `${host}:${port}`,
    };
  }

  // 2) Fall back to REDIS_URL.
  const url = cfg.get<string>('REDIS_URL');
  if (url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'redis:' && u.protocol !== 'rediss:') {
        logger.error(
          `REDIS_URL has unsupported protocol "${u.protocol}"; expected redis:// or rediss://`,
        );
        return null;
      }
      const isTls = u.protocol === 'rediss:';
      const port = u.port ? Number(u.port) : isTls ? 6380 : 6379;
      const username = u.username ? decodeURIComponent(u.username) : undefined;
      const password = u.password ? decodeURIComponent(u.password) : undefined;
      return {
        host: u.hostname,
        port,
        username,
        password,
        tls: isTls ? { rejectUnauthorized: false } : undefined,
        maskedHost: `${u.hostname}:${port}`,
      };
    } catch (err) {
      logger.error(
        `REDIS_URL is set but unparseable: ${(err as Error).message}`,
      );
      return null;
    }
  }

  return null;
}

function defaultJobOpts() {
  return {
    attempts: 3,
    backoff: {
      type: 'exponential' as const,
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  };
}

/**
 * Build ioredis options for a specific Bull connection role.
 *
 * Bull v4 spawns three Redis connections internally:
 *   - `client`      — used for normal commands
 *   - `subscriber`  — used for pub/sub (must NOT have maxRetriesPerRequest or enableReadyCheck)
 *   - `bclient`     — used for blocking commands (must NOT have maxRetriesPerRequest or enableReadyCheck)
 *
 * If we let `@nestjs/bull` pass a single options object to all three, Bull
 * throws `Using a redis instance with enableReadyCheck or maxRetriesPerRequest
 * for bclient/subscriber is not permitted.` (See OptimalBits/bull#1873.)
 *
 * The fix is to provide a `createClient` factory that returns a fresh
 * ioredis instance per role with the correct options.
 */
function buildRedisOptions(
  r: ResolvedRedis,
  type: 'client' | 'subscriber' | 'bclient',
): RedisOptions {
  const base: RedisOptions = {
    host: r.host,
    port: r.port,
    username: r.username,
    password: r.password,
    tls: r.tls,
    lazyConnect: false,
    retryStrategy: (times: number) => {
      if (times > 10) {
        logger.error(
          `Bull ${type} Redis connection failed after ${times} retries (${r.maskedHost})`,
        );
        return null;
      }
      return Math.min(times * 1000, 10_000);
    },
    reconnectOnError: () => true,
  };

  if (type === 'client') {
    // The main client may use ready-check; we keep it permissive so we
    // don't throw on transient hiccups.
    return {
      ...base,
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    };
  }

  // Bull strictly requires these to be unset / null for bclient + subscriber.
  return {
    ...base,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
  };
}

export const getBullConfig = (
  configService: ConfigService,
): BullModuleOptions => {
  const r = resolveRedisConnection(configService);

  if (!r) {
    const isProd = configService.get<string>('NODE_ENV') === 'production';
    const msg =
      'Bull config: neither REDIS_URL nor REDIS_HOST is set. ' +
      'Queues will not function.';
    if (isProd) {
      logger.error(`${msg} Aborting startup (production).`);
      // Fail fast — let Nest crash with a clear message.
      throw new Error(msg);
    }
    logger.warn(`${msg} Using localhost:6379 fallback (dev).`);
    const fallback: ResolvedRedis = {
      host: 'localhost',
      port: 6379,
      maskedHost: 'localhost:6379',
    };
    return {
      createClient: (type) =>
        new IORedis(buildRedisOptions(fallback, type)) as Redis,
      defaultJobOptions: defaultJobOpts(),
    };
  }

  logger.log(`Bull queue connecting to Redis at ${r.maskedHost}`);

  return {
    // Use createClient factory so each Bull connection role
    // (client / subscriber / bclient) gets a fresh, correctly-configured
    // ioredis instance. This prevents the
    // "enableReadyCheck or maxRetriesPerRequest is not permitted" error.
    createClient: (type) => new IORedis(buildRedisOptions(r, type)) as Redis,
    defaultJobOptions: defaultJobOpts(),
  };
};
