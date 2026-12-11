import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from './audit.service';
import { CsrfGuard } from './csrf.guard';
import { LocalRateLimitStore, RATE_LIMIT_STORE, RateLimitService, RedisRestRateLimitStore } from './rate-limit.service';

@Global()
@Module({
  providers: [
    AuditService,
    CsrfGuard,
    {
      provide: RATE_LIMIT_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        if (config.get<string>('security.rateLimitStore') === 'redis') {
          return new RedisRestRateLimitStore(
            config.getOrThrow<string>('security.redisRestUrl'),
            config.getOrThrow<string>('security.redisRestToken'),
          );
        }
        return new LocalRateLimitStore();
      },
    },
    { provide: RateLimitService, inject: [RATE_LIMIT_STORE], useFactory: (store: any) => new RateLimitService(store) },
  ],
  exports: [AuditService, CsrfGuard, RateLimitService],
})
export class SecurityModule {}
