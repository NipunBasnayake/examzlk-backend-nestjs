import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { cookies?: Record<string, string> }>();
    const origin = request.headers.origin;
    const referer = request.headers.referer;
    const allowed = this.config.get<string[]>('cors.origins', []);
    let source = origin;
    if (!source && referer) {
      try { source = new URL(referer).origin; } catch { throw new ForbiddenException('Cross-site request rejected'); }
    }
    if (!source || !allowed.includes(source)) throw new ForbiddenException('Cross-site request rejected');
    const cookie = request.cookies?.[this.config.get<string>('security.csrfCookieName', 'examz_csrf')];
    const header = request.headers['x-csrf-token'];
    if (typeof cookie !== 'string' || typeof header !== 'string' || cookie.length !== header.length || !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) throw new ForbiddenException('CSRF validation failed');
    return true;
  }
}
