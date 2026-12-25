import { ConflictException, NotFoundException } from '@nestjs/common';
import { MarkingService } from './marking.service';
import { PrismaService } from '../database/prisma.service';

describe('MarkingService', () => {
  const tenantId = '10000000-0000-4000-8000-000000000001';
  const attemptId = '20000000-0000-4000-8000-000000000002';
  const questionId = '30000000-0000-4000-8000-000000000003';
  const markerId = '40000000-0000-4000-8000-000000000004';

  function setup() {
    const upsertQuestionMark = jest.fn();
    const prisma = {
      examAttempt: { findFirst: jest.fn() },
      examResult: { findFirst: jest.fn(), upsert: jest.fn() },
      examQuestionMark: { upsert: upsertQuestionMark },
      $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => callback({
        examQuestionMark: { upsert: upsertQuestionMark },
      })),
    };
    return { prisma, service: new MarkingService(prisma as unknown as PrismaService) };
  }

  it('rejects marks above the paper question maximum', async () => {
    const { prisma, service } = setup();
    prisma.examAttempt.findFirst.mockResolvedValue({ paper: { questions: [{ questionId, marks: 5 }] } });
    prisma.examResult.findFirst.mockResolvedValue(null);

    await expect(service.saveMark(tenantId, attemptId, questionId, markerId, 6)).rejects.toThrow('Awarded marks cannot exceed the question maximum');
    expect(prisma.examQuestionMark.upsert).not.toHaveBeenCalled();
  });

  it('rejects marks for a question outside the assigned paper', async () => {
    const { prisma, service } = setup();
    prisma.examAttempt.findFirst.mockResolvedValue({ paper: { questions: [{ questionId, marks: 5 }] } });

    await expect(service.saveMark(tenantId, attemptId, '50000000-0000-4000-8000-000000000005', markerId, 2)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.examQuestionMark.upsert).not.toHaveBeenCalled();
  });

  it('prevents changes after a result has been published', async () => {
    const { prisma, service } = setup();
    prisma.examAttempt.findFirst.mockResolvedValue({ paper: { questions: [{ questionId, marks: 5 }] } });
    prisma.examResult.findFirst.mockResolvedValue({ status: 'PUBLISHED' });

    await expect(service.saveMark(tenantId, attemptId, questionId, markerId, 2)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.examQuestionMark.upsert).not.toHaveBeenCalled();
  });
});
