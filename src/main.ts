import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
function configSafeProduction() { return process.env.NODE_ENV === 'production'; }
function configTrustProxy() { return process.env.TRUST_PROXY === 'true'; }
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.use(cookieParser());
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', configTrustProxy());
  app.use((request: Request & { requestId?: string }, response: Response, next: NextFunction) => {
    const supplied = request.headers['x-request-id'];
    const requestId = typeof supplied === 'string' && /^[a-zA-Z0-9._:-]{8,100}$/.test(supplied) ? supplied : randomUUID();
    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    response.setHeader('Content-Security-Policy', \"default-src 'none'; frame-ancestors 'none'; base-uri 'none'\");
    if (configSafeProduction()) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  const config = app.get(ConfigService);
  app.enableShutdownHooks();
  app.setGlobalPrefix(config.getOrThrow<string>('app.prefix'));
  app.enableCors({ origin: config.get<string[]>('cors.origins'), credentials: true, allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Workspace-Id', 'X-Refresh-Request-Id', 'X-CSRF-Token', 'X-Request-Id'], exposeHeaders: ['X-Request-Id', 'Retry-After'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.listen(config.getOrThrow<number>('app.port'));
}
void bootstrap();
