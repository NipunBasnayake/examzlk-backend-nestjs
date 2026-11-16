import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.use(cookieParser());
  const config = app.get(ConfigService);
  app.enableShutdownHooks();
  app.setGlobalPrefix(config.getOrThrow<string>('app.prefix'));
  app.enableCors({ origin: config.get<string[]>('cors.origins'), credentials: true, allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Workspace-Id', 'X-Refresh-Request-Id', 'X-CSRF-Token'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.listen(config.getOrThrow<number>('app.port'));
}
void bootstrap();
