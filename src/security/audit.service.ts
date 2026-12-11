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
  async recordSecurity(input: SecurityInput) {
    return this.prisma.securityEvent.create({ data: {
      userId: input.userId, tenantId: input.tenantId, type: input.type, severity: input.severity,
      correlationId: input.correlationId, metadata: input.metadata,
    } });
  }
}
