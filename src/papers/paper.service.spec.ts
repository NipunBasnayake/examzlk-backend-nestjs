import { PaperService } from './paper.service';
import { PrismaService } from '../database/prisma.service';

describe('PaperService', () => {
  it('always scopes paper lists to the active tenant and applies bounded pagination', async () => {
    const prisma = {
      paper: { findMany: jest.fn().mockResolvedValue([{ questions: [] }]), count: jest.fn().mockResolvedValue(1) },
    };
    const service = new PaperService(prisma as unknown as PrismaService);
    const result = await service.list('tenant-a', { page: 2, limit: 500 } as never);
    expect(result).toMatchObject({ page: 2, limit: 100, total: 1, totalPages: 1 });
    expect(prisma.paper.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-a' }),
      skip: 100,
      take: 100,
    }));
  });
});
