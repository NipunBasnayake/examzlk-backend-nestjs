import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class TenantService {
  constructor(private readonly prisma: PrismaService) {}
  async create(userId: string, input: { name: string; slug: string }) {
    const owner = await this.prisma.role.findUnique({ where: { code: 'TENANT_OWNER' } });
    if (!owner) throw new ConflictException('Tenant roles are not seeded');
    return this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({ data: { name: input.name.trim(), slug: input.slug.trim().toLowerCase() } });
      const membership = await tx.tenantMembership.create({ data: { tenantId: tenant.id, userId, status: 'ACTIVE', joinedAt: new Date() } });
      await tx.roleAssignment.create({ data: { tenantId: tenant.id, membershipId: membership.id, roleId: owner.id } });
      return { id: tenant.id, name: tenant.name, slug: tenant.slug, status: tenant.status, membershipId: membership.id, role: owner.code };
    });
  }
  list(userId: string) { return this.prisma.tenant.findMany({ where: { status: 'ACTIVE', memberships: { some: { userId, status: 'ACTIVE' } } }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, status: true } }); }
  async context(userId: string, tenantId: string) {
    if (!tenantId) throw new BadRequestException('X-Workspace-Id is required');
    if (!isUUID(tenantId)) throw new BadRequestException('X-Workspace-Id must be a UUID');
    const membership = await this.prisma.tenantMembership.findFirst({ where: { tenantId, userId, status: 'ACTIVE', tenant: { status: 'ACTIVE' } }, include: { tenant: true, assignments: { where: { status: 'ACTIVE' }, include: { role: { include: { permissions: { include: { permission: true } } } } } } } });
    if (!membership) throw new ForbiddenException('Workspace access denied');
    const roles = membership.assignments.map((assignment) => assignment.role.code); const permissions = [...new Set(membership.assignments.flatMap((a) => a.role.permissions.map((rp) => rp.permission.code)))];
    return { tenant: { id: membership.tenant.id, name: membership.tenant.name, slug: membership.tenant.slug, status: membership.tenant.status }, membership: { id: membership.id, status: membership.status }, roles, permissions, version: membership.version };
  }
  async update(userId: string, tenantId: string, input: { name?: string }) { await this.requireOwner(userId, tenantId); return this.prisma.tenant.update({ where: { id: tenantId }, data: { name: input.name?.trim() } }); }
  async setStatus(userId: string, tenantId: string, status: 'SUSPENDED' | 'CLOSED') { await this.requireOwner(userId, tenantId); if (status === 'CLOSED') { const count = await this.prisma.tenantMembership.count({ where: { tenantId, status: 'ACTIVE' } }); if (count < 1) throw new ConflictException('Tenant must retain an active owner before closure'); } return this.prisma.tenant.update({ where: { id: tenantId }, data: { status, closedAt: status === 'CLOSED' ? new Date() : null } }); }
  private async requireOwner(userId: string, tenantId: string) { const owner = await this.prisma.tenantMembership.findFirst({ where: { tenantId, userId, status: 'ACTIVE', assignments: { some: { status: 'ACTIVE', role: { code: { in: ['TENANT_OWNER', 'TENANT_ADMIN'] } } } } } }); if (!owner) throw new ForbiddenException('Tenant administration permission required'); return owner; }
}
