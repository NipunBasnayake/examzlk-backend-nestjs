import { Global, Module } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard';
import { LocalRateLimitStore, RateLimitService } from './rate-limit.service';
@Global()
@Module({ providers: [LocalRateLimitStore, RateLimitService, CsrfGuard], exports: [CsrfGuard, RateLimitService] })
export class SecurityModule {}
