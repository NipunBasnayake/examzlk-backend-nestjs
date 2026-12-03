import { AcademicService } from './academic.service';

describe('AcademicService tenant isolation', () => {
  const prisma = {
    subject: { findMany: jest.fn(), create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), count: jest.fn() },
    academicClass: { findMany: jest.fn(), create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    classSubject: { createMany: jest.fn(), deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: AcademicService;
  beforeEach(() => { jest.clearAllMocks(); service = new AcademicService(prisma as never); });
  it('scopes subject listing to the active workspace', async () => {
    prisma.subject.findMany.mockResolvedValue([]);
    await service.listSubjects('tenant-a', 'math');
    expect(prisma.subject.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-a', status: 'ACTIVE' }) }));
  });
  it('rejects class subject links from another workspace', async () => {
    prisma.subject.count.mockResolvedValue(0);
    await expect(service.createClass('tenant-a', { code: 'G10', name: 'Grade 10', subjectIds: ['00000000-0000-4000-8000-000000000001'] })).rejects.toThrow('One or more subjects are unavailable');
  });
  it('does not expose archived or cross-tenant subjects', async () => {
    prisma.subject.findFirst.mockResolvedValue(null);
    await expect(service.updateSubject('tenant-a', 'subject-b', { name: 'Mathematics' })).rejects.toThrow('Subject not found');
    expect(prisma.subject.findFirst).toHaveBeenCalledWith({ where: { id: 'subject-b', tenantId: 'tenant-a', status: 'ACTIVE' } });
  });
});
