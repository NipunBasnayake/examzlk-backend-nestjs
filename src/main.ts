import 'reflect-metadata';
import { Logger, LogLevel, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

function configSafeProduction() { return process.env.NODE_ENV === 'production'; }

function redactStartupText(value: string) {
  return value
    .replace(/(postgres(?:ql)?(?:\+[^:]+)?:\/\/[^:]+:)[^@\s]+@/gi, '$1[REDACTED]@')
    .replace(/(password|secret|token|authorization|cookie)(\s*[=:]\s*)[^,\s]+/gi, '$1$2[REDACTED]');
}

function structuredLog(logger: Logger, level: 'log' | 'warn' | 'error', event: string, data: Record<string, unknown>) {
  logger[level](JSON.stringify({ timestamp: new Date().toISOString(), event, ...data }));
}

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  process.on('unhandledRejection', (reason: unknown) => {
    const message = reason instanceof Error ? redactStartupText(reason.message) : 'Unknown unhandled rejection';
    logger.error(JSON.stringify({ timestamp: new Date().toISOString(), event: 'unhandled_rejection', error: message }));
  });
  process.on('uncaughtException', (error: Error) => {
    logger.error(JSON.stringify({ timestamp: new Date().toISOString(), event: 'uncaught_exception', error: redactStartupText(error.message), stack: error.stack ? redactStartupText(error.stack) : undefined }));
    process.exitCode = 1;
  });

  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  app.use(cookieParser());
  const config = app.get(ConfigService);
  const logLevels: LogLevel[] = config.get<string>('app.nodeEnv', 'development') === 'production'
    ? ['log', 'warn', 'error']
    : ['log', 'warn', 'error', 'debug', 'verbose'];
  app.useLogger(logLevels);
  const httpLogger = new Logger('HTTP');
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', config.get('app.trustProxy', false));
  app.use((request: Request & { requestId?: string }, response: Response, next: NextFunction) => {
    const startedAt = process.hrtime.bigint();
    let logged = false;
    const supplied = request.headers['x-request-id'];
    const requestId = typeof supplied === 'string' && /^[a-zA-Z0-9._:-]{8,100}$/.test(supplied) ? supplied : randomUUID();
    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    if (configSafeProduction()) response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    response.once('finish', () => {
      if (logged) return;
      logged = true;
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const statusCode = response.statusCode;
      const event = statusCode === 401 ? 'auth_failure' : 'http_request';
      const payload = {
        method: request.method,
        url: request.path,
        statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        requestId,
      };
      if (statusCode >= 500) structuredLog(httpLogger, 'error', event, payload);
      else if (statusCode >= 400) structuredLog(httpLogger, 'warn', event, payload);
      else structuredLog(httpLogger, 'log', event, payload);
    });
    next();
  });
  app.enableShutdownHooks();
  app.setGlobalPrefix(config.getOrThrow<string>('app.prefix'));
  app.enableCors({ origin: config.get<string[]>('cors.origins'), credentials: true, allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Workspace-Id', 'X-Refresh-Request-Id', 'X-CSRF-Token', 'X-Request-Id'], exposeHeaders: ['X-Request-Id', 'Retry-After'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  const host = '0.0.0.0';
  const port = config.getOrThrow<number>('app.port');
  const prefix = config.getOrThrow<string>('app.prefix');
  await app.listen(port, host);
  logger.log('ExamzLK Backend Started Successfully');
  logger.log(`Environment: ${config.get<string>('app.nodeEnv', 'development')}`);
  logger.log(`Host: ${host}`);
  logger.log(`Port: ${port}`);
  logger.log(`API: http://localhost:${port}/${prefix}`);
  logger.log(`Health: http://localhost:${port}/${prefix}/health/live`);
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? redactStartupText(error.message) : 'Unknown startup failure';
  const stack = error instanceof Error && error.stack ? redactStartupText(error.stack) : undefined;
  const logger = new Logger('Bootstrap');
  logger.error(`ExamzLK Backend failed to start: ${message}`, stack);
  process.exitCode = 1;
});
