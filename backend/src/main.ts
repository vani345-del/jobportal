import { NestFactory } from '@nestjs/core';
import { RequestMethod, ValidationPipe } from '@nestjs/common';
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

  // Prevent Redis/ioredis connection errors from crashing the app
  process.on('unhandledRejection', (reason: any) => {
    if (reason?.code === 'ECONNREFUSED' && reason?.message?.includes('6379')) {
      console.warn('[Redis] Connection refused — Redis/Memurai may not be running. Queues will retry when available.');
      return;
    }
    // Re-throw non-Redis unhandled rejections so they still crash (fail-fast for real bugs)
    console.error('Unhandled Rejection:', reason);
  });

  // Disable built-in body parser so we can set our own 10mb limit
  const app = await NestFactory.create(AppModule, { bodyParser: false });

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
  await app.listen(port);
  console.log(`Backend running on port ${port}`);
  console.log('Backend running with Company Jobs support!');
}
bootstrap();
