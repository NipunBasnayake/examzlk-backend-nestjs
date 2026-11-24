import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../database/prisma.service';
import type { AuthenticatedRequest } from '../auth/auth.types';

export interface WorkspaceRequest extends AuthenticatedRequest { workspace?: { tenantId: string; membershipId: string; userId: string } }
@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<WorkspaceRequest>();
    if (!request.user) throw new UnauthorizedException('Authentication required');
    const tenantId = request.headers['x-workspace-id'];
    if (typeof tenantId !== 'string') throw new BadRequestException('X-Workspace-Id is required');
    if (!isUUID(tenantId)) throw new BadRequestException('X-Workspace-Id must be a UUID');
    const membership = await this.prisma.tenantMembership.findFirst({ where: { tenantId, userId: request.user.sub, status: 'ACTIVE', tenant: { status: 'ACTIVE' } } });
    if (!membership) throw new ForbiddenException('Workspace access denied');
    request.workspace = { tenantId, membershipId: membership.id, userId: request.user.sub }; return true;
  }
}
