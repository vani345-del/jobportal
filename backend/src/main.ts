import { NestFactory } from '@nestjs/core';
import { Logger, RequestMethod, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import * as express from 'express';
import cookieParser from 'cookie-parser';

const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/;
const HAS_ZONE_PATTERN = /(Z|[+-]\d{2}:?\d{2})$/i;

function normalizeTimestampString(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return input;
  }

  const isoLike = trimmed.replace(' ', 'T');
  if (!TIMESTAMP_PATTERN.test(isoLike)) {
    return input;
  }

  const millisecondPrecision = isoLike.replace(/(\.\d{3})\d+/, '$1');
  const normalizedOffset = millisecondPrecision.replace(
    /([+-]\d{2})(\d{2})$/,
    '$1:$2',
  );

  if (HAS_ZONE_PATTERN.test(normalizedOffset)) {
    return normalizedOffset;
  }

  return `${normalizedOffset}Z`;
}

function normalizeTimestampPayload(payload: unknown): unknown {
  if (payload instanceof Date) {
    return payload.toISOString();
  }

  if (typeof payload === 'string') {
    return normalizeTimestampString(payload);
  }

  if (Array.isArray(payload)) {
    return payload.map((item) => normalizeTimestampPayload(item));
  }

  if (payload && typeof payload === 'object') {
    const entries = Object.entries(payload as Record<string, unknown>).map(
      ([key, value]) => [key, normalizeTimestampPayload(value)],
    );
    return Object.fromEntries(entries);
  }

  return payload;
}

async function bootstrap() {
  // PRODUCTION FIX: Force UTC timezone for all operations
  // This prevents timezone-related bugs in timestamp handling
  process.env.TZ = 'UTC';

  // Prevent Redis/ioredis connection errors from crashing the app, and
  // throttle the bull bclient/subscriber error loop that floods Railway's
  // log rate limit when Bull is misconfigured. Each unique message is
  // logged at most once per minute.
  const seenRejections = new Map<string, number>();
  process.on('unhandledRejection', (reason: any) => {
    if (reason?.code === 'ECONNREFUSED' && reason?.message?.includes('6379')) {
      console.warn(
        '[Redis] Connection refused — Redis/Memurai may not be running. Queues will retry when available.',
      );
      return;
    }

    const message = String(reason?.message ?? reason ?? 'unknown');

    // Bull v4 throws this on every (re)connect when the Redis client has
    // enableReadyCheck/maxRetriesPerRequest set. Suppress the spam — the
    // first occurrence is enough to diagnose, and we don't want to blow
    // through Railway's 500 logs/sec limit while the operator deploys
    // the fix.
    if (message.includes('bclient/subscriber is not permitted')) {
      const now = Date.now();
      const last = seenRejections.get('bull-bclient') ?? 0;
      if (now - last > 60_000) {
        seenRejections.set('bull-bclient', now);
        console.error(
          '[Bull] enableReadyCheck/maxRetriesPerRequest set on bclient/subscriber. ' +
            'See backend/src/config/bull.config.ts. (Subsequent errors suppressed for 60s.)',
        );
      }
      return;
    }

    // Re-log non-Redis unhandled rejections (rate-limited per unique message)
    const now = Date.now();
    const last = seenRejections.get(message) ?? 0;
    if (now - last > 60_000) {
      seenRejections.set(message, now);
      console.error('Unhandled Rejection:', reason);
    }
  });

  // Disable built-in body parser so we can set our own 10mb limit
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    // Disable logger in production to prevent Railway rate limit issues
    logger: process.env.NODE_ENV === 'production' 
      ? ['error', 'warn']  // Only log errors and warnings in production
      : ['log', 'error', 'warn', 'debug', 'verbose'], // Full logging in development
  });

  // Increase JSON / urlencoded body size limit (default 1mb is too small for base64 thumbnails)
  // Preserve raw body for Stripe webhook signature verification
  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Enable cookie parser to read cookies from requests
  app.use(cookieParser());

  // Normalize timestamp-like response values so clients always receive explicit UTC offsets.
  app.use((_req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) =>
      originalJson(normalizeTimestampPayload(body))) as typeof res.json;
    next();
  });

  // Enable global validation pipe with transformation
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      whitelist: true,
    }),
  );

  // Explicit CORS configuration
  const frontendUrl = process.env.FRONTEND_URL;
  const allowedOrigins = new Set(
    [frontendUrl, 'http://localhost:5173', 'http://localhost:3001'].filter(
      Boolean,
    ) as string[],
  );

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, server-to-server, mobile apps)
      if (!origin) {
        return callback(null, true);
      }
      // Allow wildcard
      if (!frontendUrl || frontendUrl === '*') {
        return callback(null, true);
      }
      // Allow exact match
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      // Allow any *.up.railway.app subdomain (covers all Railway deployments)
      if (origin.endsWith('.up.railway.app')) {
        return callback(null, true);
      }
      console.warn(`Blocked request from unauthorized origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders:
      'Content-Type, Accept, Authorization, X-Timezone, X-Time-Zone, x-timezone, x-time-zone, Last-Event-ID, last-event-id, X-Acting-As-User-Id, x-acting-as-user-id',
  });

  app.setGlobalPrefix('api', {
    exclude: [
      { path: 'webhooks/sendgrid', method: RequestMethod.POST },
      { path: 'webhooks/sendgrid/campaign', method: RequestMethod.POST },
      { path: 'webhooks/sendgrid/campaign/health', method: RequestMethod.POST },
    ],
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
  
  // Only log startup info once in production
  if (process.env.NODE_ENV !== 'production') {
    console.log(`Backend running on port ${port}`);
    console.log('Backend running with Company Jobs support!');
  }
  
  // ============================================================================
  // Startup feature-flag banner
  //
  // Single-line JSON dump of the env vars that govern campaign processing
  // so operators can verify configuration from the very first log line
  // (see campaign-bulk-email-stuck-in-progress spec, Req 5.1-5.3).
  // The banner intentionally redacts secret material — only presence is
  // logged for keys.
  // ============================================================================
  const bootstrapLogger = new Logger('Bootstrap');
  const banner = {
    EMAIL_QUEUE_ENABLED: process.env.EMAIL_QUEUE_ENABLED ?? '<unset>',
    CAMPAIGN_RECOVERY_MODE: process.env.CAMPAIGN_RECOVERY_MODE ?? 'requeue',
    SENDGRID_WEBHOOK_SIGNING_KEY: process.env.SENDGRID_WEBHOOK_SIGNING_KEY
      ? 'set'
      : 'MISSING',
    REDIS: process.env.REDIS_URL
      ? 'url'
      : process.env.REDIS_HOST
        ? `${process.env.REDIS_HOST}:${process.env.REDIS_PORT ?? 6379}`
        : 'MISSING',
    NODE_ENV: process.env.NODE_ENV ?? '<unset>',
  };
  
  // Only log banner once at startup
  bootstrapLogger.log(`Startup complete - port ${port}`);
  if (process.env.NODE_ENV !== 'production') {
    bootstrapLogger.log(`Feature flags: ${JSON.stringify(banner)}`);
  }

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction) {
    if (process.env.EMAIL_QUEUE_ENABLED !== 'true') {
      bootstrapLogger.warn(
        'CAMPAIGN: EMAIL_QUEUE_ENABLED != "true" in production — campaign API endpoints will return 503',
      );
    }
    if (!process.env.SENDGRID_WEBHOOK_SIGNING_KEY) {
      bootstrapLogger.warn(
        'CAMPAIGN: SENDGRID_WEBHOOK_SIGNING_KEY is missing — webhook events cannot be verified',
      );
    }
    if (!process.env.REDIS_URL && !process.env.REDIS_HOST) {
      bootstrapLogger.error(
        'CAMPAIGN: no Redis configured (set REDIS_URL or REDIS_HOST) — queue will not function',
      );
    }
  }
}
bootstrap();
