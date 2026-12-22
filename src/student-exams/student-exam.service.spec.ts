import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StudentExamService, presentStudentQuestion } from './student-exam.service';
describe('presentStudentQuestion', () => {
  it('returns the student snapshot without answer or marking fields', () => {
    const result = presentStudentQuestion({ id: 'pq', marks: 5, sectionTitle: null, questionSnapshot: { stem: { text: '2 + 2?' }, options: [{ optionKey: 'A', content: { text: '4' } }] } });
    expect(result.id).toBe('pq');
    expect(result.question).toHaveProperty('stem');
    expect(result.question).not.toHaveProperty('answerKey');
    expect(result.question).not.toHaveProperty('explanation');
  });
});

describe('StudentExamService answer persistence', () => {
  it('locks the attempt and rejects an answer write after submission', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{
        id: 'attempt', status: 'SUBMITTED', expiresAt: new Date(Date.now() + 60_000), paperId: 'paper',
      }]),
      paperQuestion: { findFirst: jest.fn() },
      examAttemptAnswer: { upsert: jest.fn() },
    };
    const prisma = {
      studentProfile: { findFirst: jest.fn().mockResolvedValue({ id: 'student' }) },
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    } as unknown as PrismaService;
    const service = new StudentExamService(prisma);

    await expect(service.saveAnswer('tenant', 'membership', 'attempt', 'question', { text: 'answer' }))
      .rejects.toBeInstanceOf(ConflictException);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.examAttemptAnswer.upsert).not.toHaveBeenCalled();
  });
});
