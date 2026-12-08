import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExaminationService } from './examination.service';

describe('ExaminationService', () => {
  const prisma = {
    examination: { findMany: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    examinationSubject: { findMany: jest.fn(), count: jest.fn() },
    examinationSession: { count: jest.fn() },
    subject: { count: jest.fn() },
    academicClass: { count: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: ExaminationService;
  beforeEach(() => { jest.clearAllMocks(); service = new ExaminationService(prisma as never); });

  it('scopes examination lists to the active tenant and excludes archived records', async () => {
    prisma.examination.findMany.mockResolvedValue([]);
    await service.list('tenant-a', { q: 'term', year: 2027 });
    expect(prisma.examination.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-a', status: { not: 'ARCHIVED' }, academicYear: 2027 }),
      take: 100,
    }));
  });

  it('does not reveal examinations outside the active tenant', async () => {
    prisma.examination.findFirst.mockResolvedValue(null);
    await expect(service.get('tenant-a', 'exam-id')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.examination.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 'tenant-a', id: 'exam-id', status: { not: 'ARCHIVED' } } }));
  });

  it('rejects invalid marks before querying or writing data', async () => {
    await expect(service.create('tenant-a', {
      title: 'Term Test', type: 'TERM_TEST', academicYear: 2027, classIds: ['class-id'],
      subjects: [{ subjectId: 'subject-id', maxMarks: 50, passMarks: 60, durationMinutes: 60 }],
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.subject.count).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires at least one subject', async () => {
    await expect(service.create('tenant-a', {
      title: 'Term Test', type: 'TERM_TEST', academicYear: 2027, classIds: ['class-id'], subjects: [],
    })).rejects.toBeInstanceOf(BadRequestException);
  });
});
