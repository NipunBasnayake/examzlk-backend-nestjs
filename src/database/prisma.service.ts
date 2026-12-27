import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log(JSON.stringify({ timestamp: new Date().toISOString(), event: 'database_connected', database: 'postgresql' }));
    } catch (error) {
      this.logger.error(JSON.stringify({ timestamp: new Date().toISOString(), event: 'database_connection_failed', error: error instanceof Error ? error.name : 'UnknownError' }));
      throw error;
    }
  }
  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.debug(JSON.stringify({ timestamp: new Date().toISOString(), event: 'database_disconnected' }));
  }
}
