import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('live') live() { return { status: 'ok', service: 'examzlk-api' }; }
  @Get('ready') async ready() { try { await this.prisma.$queryRawUnsafe('SELECT 1'); return { status: 'ok', database: 'available' }; } catch { throw new ServiceUnavailableException({ status: 'not_ready' }); } }
}
