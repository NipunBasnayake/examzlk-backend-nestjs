import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../database/prisma.service';
import type { AuthenticatedRequest } from '../auth/auth.types';

export interface WorkspaceRequest extends AuthenticatedRequest { requestId?: string; workspace?: { tenantId: string; membershipId: string; userId: string; permissions: string[] } }
@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<WorkspaceRequest>();
    if (!request.user) throw new UnauthorizedException('Authentication required');
    const tenantId = request.headers['x-workspace-id'];
    if (typeof tenantId !== 'string') throw new BadRequestException('X-Workspace-Id is required');
    if (!isUUID(tenantId)) throw new BadRequestException('X-Workspace-Id must be a UUID');
    const membership = await this.prisma.tenantMembership.findFirst({ where: { tenantId, userId: request.user.sub, status: 'ACTIVE', tenant: { status: 'ACTIVE' } }, include: { assignments: { where: { status: 'ACTIVE', role: { status: 'ACTIVE' } }, include: { role: { include: { permissions: { include: { permission: { select: { code: true } } } } } } } } } });
    if (!membership) throw new ForbiddenException('Workspace access denied');
    const permissions = [...new Set(membership.assignments.flatMap((assignment) => assignment.role.permissions.map((item) => item.permission.code)))];
    request.workspace = { tenantId, membershipId: membership.id, userId: request.user.sub, permissions }; return true;
  }
}
