import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AppController } from './app.controller';
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, load: [configuration], validate: validateEnvironment }), DatabaseModule, HealthModule], controllers: [AppController] })
export class AppModule {}
