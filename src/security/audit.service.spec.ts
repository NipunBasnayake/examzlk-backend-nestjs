import { AuditService } from './audit.service';
import { PrismaService } from '../database/prisma.service';

describe('AuditService', () => {
  it('always scopes audit and security-event reads to the active tenant', async () => {
    const prisma = {
      auditLog: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
      securityEvent: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    };
    const service = new AuditService(prisma as unknown as PrismaService);
    const result = await service.listTenant('tenant-123', 2, 500);
    expect(result).toMatchObject({ page: 2, limit: 100, total: 0, securityTotal: 0 });
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 'tenant-123' }, skip: 100, take: 100 }));
    expect(prisma.securityEvent.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 'tenant-123' }, skip: 100, take: 100 }));
  });
});
