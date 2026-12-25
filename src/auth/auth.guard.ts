import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { AuthenticatedRequest, AccessClaims } from './auth.types';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly config: ConfigService, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Authentication required');
    try {
      request.user = this.jwt.verify<AccessClaims>(header.slice(7), { secret: this.config.getOrThrow<string>('jwt.accessSecret'), algorithms: ['HS256'], issuer: 'exams.lk', audience: 'exams.lk:api' });
      const user = await this.prisma.user.findUnique({ where: { id: request.user.sub }, select: { status: true, sessionVersion: true } });
      if (!user || user.status !== 'ACTIVE' || user.sessionVersion !== request.user.sessionVersion) throw new UnauthorizedException('Authentication required');
      return true;
    } catch { throw new UnauthorizedException('Authentication required'); }
  }
}

export function clearRefreshCookie(response: Response, name: string, secure = process.env.NODE_ENV === 'production', path = '/api/v1/auth') {
  response.clearCookie(name, { httpOnly: true, sameSite: 'lax', secure, path });
}
