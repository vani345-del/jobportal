import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import * as express from 'express';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  // Disable built-in body parser so we can set our own 10mb limit
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // Increase JSON / urlencoded body size limit (default 1mb is too small for base64 thumbnails)
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Enable cookie parser to read cookies from requests
  app.use(cookieParser());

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
  app.enableCors({
    origin: (origin, callback) => {
      // Allow any origin for debugging if FRONTEND_URL is not set, 
      // otherwise restrict to FRONTEND_URL or allow null (for local requests like postman)
      if (!frontendUrl || !origin || origin === frontendUrl || frontendUrl === '*' || origin === 'http://localhost:5173') {
        callback(null, true);
      } else {
        console.warn(`Blocked request from unauthorized origin: ${origin}`);
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: 'Content-Type, Accept, Authorization, X-Timezone, X-Time-Zone, x-timezone, x-time-zone',
  });

  app.setGlobalPrefix('api');

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Backend running on port ${port}`);
  console.log('Backend running with Company Jobs support!');
}
bootstrap();
