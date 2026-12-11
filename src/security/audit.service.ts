import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

type AuditInput = { actorUserId?: string; tenantId?: string; action: string; resourceType: string; resourceId?: string; outcome?: string; correlationId?: string; metadata?: Prisma.InputJsonObject };
type SecurityInput = { userId?: string; tenantId?: string; type: string; severity: 'LOW'|'MEDIUM'|'HIGH'|'CRITICAL'; correlationId?: string; metadata?: Prisma.InputJsonObject };

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}
  async recordAudit(input: AuditInput) {
    return this.prisma.auditLog.create({ data: {
      actorUserId: input.actorUserId, tenantId: input.tenantId, action: input.action,
      resourceType: input.resourceType, resourceId: input.resourceId, outcome: input.outcome ?? 'SUCCESS',
      correlationId: input.correlationId, metadata: input.metadata,
    } });
  }
  async listTenant(tenantId: string, page = 1, limit = 25) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const where = { tenantId };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (safePage - 1) * safeLimit, take: safeLimit, select: { id: true, actorUserId: true, action: true, resourceType: true, resourceId: true, outcome: true, correlationId: true, metadata: true, createdAt: true } }),
      this.prisma.auditLog.count({ where }),
    ]);
    const [securityEvents, securityTotal] = await Promise.all([
      this.prisma.securityEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (safePage - 1) * safeLimit, take: safeLimit, select: { id: true, userId: true, type: true, severity: true, correlationId: true, metadata: true, createdAt: true } }),
      this.prisma.securityEvent.count({ where }),
    ]);
    return { items, total, securityEvents, securityTotal, page: safePage, limit: safeLimit, totalPages: Math.ceil(total / safeLimit) };
  }
  async recordSecurity(input: SecurityInput) {
    return this.prisma.securityEvent.create({ data: {
      userId: input.userId, tenantId: input.tenantId, type: input.type, severity: input.severity,
      correlationId: input.correlationId, metadata: input.metadata,
    } });
  }
}
