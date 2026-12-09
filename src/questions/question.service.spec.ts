import { BadRequestException, NotFoundException } from '@nestjs/common';
import { QuestionService } from './question.service';
import { TopicService } from './topic.service';

describe('QuestionService', () => {
  const prisma = {
    question: { findMany: jest.fn(), count: jest.fn() },
    subject: { findFirst: jest.fn() },
    topic: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: QuestionService;
  beforeEach(() => { jest.clearAllMocks(); service = new QuestionService(prisma as never); });

  it('scopes question search and pagination to the active tenant', async () => {
    prisma.question.findMany.mockResolvedValue([]);
    prisma.question.count.mockResolvedValue(0);
    const result = await service.list('tenant-a', { page: 2, limit: 10, subjectId: 'subject-a' });
    expect(result).toMatchObject({ page: 2, limit: 10, total: 0, totalPages: 0 });
    expect(prisma.question.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-a', subjectId: 'subject-a', status: { not: 'ARCHIVED' } }),
      skip: 10, take: 10,
    }));
  });

  it('rejects a single-choice question with more than one correct option', async () => {
    prisma.subject.findFirst.mockResolvedValue({ id: 'subject-a' });
    await expect(service.create('tenant-a', 'user-a', {
      subjectId: 'subject-a', code: 'MATH-001', type: 'MCQ_SINGLE', stem: { text: 'Choose' },
      options: [{ optionKey: 'A', content: { text: 'A' }, displayOrder: 0 }, { optionKey: 'B', content: { text: 'B' }, displayOrder: 1 }],
      answerKey: { correctOptionKeys: ['A', 'B'] },
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('TopicService', () => {
  const prisma = {
    subject: { findFirst: jest.fn() },
    topic: { findFirst: jest.fn() },
  };
  let service: TopicService;
  beforeEach(() => { jest.clearAllMocks(); service = new TopicService(prisma as never); });

  it('does not allow a parent topic from another workspace', async () => {
    prisma.subject.findFirst.mockResolvedValue({ id: 'subject-a' });
    prisma.topic.findFirst.mockResolvedValue(null);
    await expect(service.create('tenant-a', {
      subjectId: 'subject-a', parentId: 'foreign-topic', name: 'Algebra',
    })).rejects.toBeInstanceOf(NotFoundException);
  });
});
