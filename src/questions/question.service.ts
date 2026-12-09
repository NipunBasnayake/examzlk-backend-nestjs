import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, QuestionDifficulty, QuestionReviewDecision, QuestionStatus, QuestionType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { CreateQuestionAssetDto, CreateQuestionDto, QuestionListQueryDto, ReviewQuestionDto, UpdateQuestionDto } from './question.dto';

const questionInclude = {
  subject: { select: { id: true, code: true, name: true } },
  topic: { select: { id: true, name: true, slug: true } },
  options: { orderBy: { displayOrder: 'asc' as const } },
  tags: { include: { tag: { select: { id: true, name: true } } } },
  assets: { orderBy: { createdAt: 'asc' as const } },
  _count: { select: { versions: true, reviews: true } },
};

@Injectable()
export class QuestionService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: QuestionListQueryDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const where: Prisma.QuestionWhereInput = {
      tenantId,
      status: query.status ?? { not: 'ARCHIVED' },
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.topicId ? { topicId: query.topicId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.q ? { OR: [{ code: { contains: query.q, mode: 'insensitive' } }, { subject: { name: { contains: query.q, mode: 'insensitive' } } }] } : {}),
    };
    const [items,total] = await Promise.all([
      this.prisma.question.findMany({ where, include: questionInclude, orderBy: [{ updatedAt: 'desc' }, { code: 'asc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.question.count({ where }),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }


  async importMany(tenantId: string, userId: string, questions: CreateQuestionDto[]) {
    const results: Array<{ row: number; id?: string; code: string; error?: string }> = [];
    for (const [index, question] of questions.entries()) {
      try {
        const created = await this.create(tenantId, userId, question);
        results.push({ row: index + 1, id: created.id, code: created.code });
      } catch (error) {
        results.push({ row: index + 1, code: question.code, error: error instanceof Error ? error.message : 'Import failed' });
      }
    }
    return { total: questions.length, imported: results.filter(item => item.id).length, failed: results.filter(item => item.error).length, results };
  }

  async exportQuestions(tenantId: string, filters: Pick<QuestionListQueryDto, 'subjectId' | 'topicId' | 'type' | 'difficulty' | 'status'>) {
    return this.prisma.question.findMany({
      where: { tenantId, status: filters.status ?? { not: 'ARCHIVED' }, ...(filters.subjectId ? { subjectId: filters.subjectId } : {}), ...(filters.topicId ? { topicId: filters.topicId } : {}), ...(filters.type ? { type: filters.type } : {}), ...(filters.difficulty ? { difficulty: filters.difficulty } : {}) },
      include: { subject: { select: { code: true, name: true } }, topic: { select: { name: true } }, options: { orderBy: { displayOrder: 'asc' } }, tags: { include: { tag: { select: { name: true } } } } },
      orderBy: [{ subjectId: 'asc' }, { code: 'asc' }], take: 1000,
    });
  }

  async get(tenantId: string, id: string) {
    const item = await this.prisma.question.findFirst({ where: { tenantId, id, status: { not: 'ARCHIVED' } }, include: questionInclude });
    if (!item) throw new NotFoundException('Question not found');
    return item;
  }

  async create(tenantId: string, userId: string, dto: CreateQuestionDto) {
    await this.assertReferences(tenantId, dto.subjectId, dto.topicId);
    this.validateContent(dto.type, dto.options ?? [], dto.answerKey);
    try {
      const question = await this.prisma.$transaction(async tx => {
        const created = await tx.question.create({ data: {
          tenantId, subjectId: dto.subjectId, topicId: dto.topicId ?? null, createdByUserId: userId,
          code: dto.code.trim().toUpperCase(), type: dto.type, difficulty: dto.difficulty ?? QuestionDifficulty.MEDIUM,
          stem: dto.stem as Prisma.InputJsonValue, explanation: dto.explanation as Prisma.InputJsonValue | undefined,
        } });
        if (dto.options?.length) await tx.questionOption.createMany({ data: dto.options.map(option => ({ tenantId, questionId: created.id, optionKey: option.optionKey, content: option.content as Prisma.InputJsonValue, displayOrder: option.displayOrder })) });
        await tx.questionAnswer.create({ data: { tenantId, questionId: created.id, answerKey: dto.answerKey as Prisma.InputJsonValue, explanation: dto.explanation as Prisma.InputJsonValue | undefined, markingScheme: dto.markingScheme as Prisma.InputJsonValue | undefined } });
        await this.replaceTags(tx, tenantId, created.id, dto.tags ?? []);
        await tx.questionVersion.create({ data: { tenantId, questionId: created.id, version: 1, createdByUserId: userId, snapshot: this.snapshot(dto) as Prisma.InputJsonValue } });
        return created;
      });
      return this.get(tenantId, question.id);
    } catch (error) { if (this.isUnique(error)) throw new ConflictException('Question code already exists in this workspace'); throw error; }
  }

  async update(tenantId: string, userId: string, id: string, dto: UpdateQuestionDto) {
    const current = await this.requireEditable(tenantId, id);
    const nextType = dto.type ?? current.type;
    const currentOptions = dto.options ?? await this.prisma.questionOption.findMany({ where: { tenantId, questionId: id }, orderBy: { displayOrder: 'asc' } });
    const nextAnswer = dto.answerKey ?? (await this.prisma.questionAnswer.findUnique({ where: { tenantId_questionId: { tenantId, questionId: id } } }))?.answerKey as Record<string, unknown> | undefined;
    if (!nextAnswer) throw new BadRequestException('An answer key is required');
    this.validateContent(nextType, currentOptions as Array<{ optionKey: string }>, nextAnswer);
    if (dto.topicId !== undefined) await this.assertReferences(tenantId, current.subjectId, dto.topicId ?? undefined);
    const updated = await this.prisma.$transaction(async tx => {
      const oldAnswer = await tx.questionAnswer.findUnique({ where: { tenantId_questionId: { tenantId, questionId: id } } });
      const oldOptions = await tx.questionOption.findMany({ where: { tenantId, questionId: id }, orderBy: { displayOrder: 'asc' } });
      const oldTags = await tx.questionTagAssignment.findMany({ where: { tenantId, questionId: id }, include: { tag: true } });
      const oldSnapshot = { code: current.code, type: current.type, difficulty: current.difficulty, status: current.status, stem: current.stem, explanation: current.explanation, options: oldOptions, answer: oldAnswer, tags: oldTags.map(t => t.tag.name) };
      await tx.questionVersion.create({ data: { tenantId, questionId: id, version: current.version, createdByUserId: userId, snapshot: oldSnapshot as Prisma.InputJsonValue } });
      await tx.question.update({ where: { id }, data: {
        code: dto.code?.trim().toUpperCase(), topicId: dto.topicId === undefined ? undefined : dto.topicId,
        type: dto.type, difficulty: dto.difficulty, stem: dto.stem as Prisma.InputJsonValue | undefined,
        explanation: dto.explanation as Prisma.InputJsonValue | null | undefined,
        version: { increment: 1 }, status: 'DRAFT',
      } });
      if (dto.options) {
        await tx.questionOption.deleteMany({ where: { tenantId, questionId: id } });
        if (dto.options.length) await tx.questionOption.createMany({ data: dto.options.map(option => ({ tenantId, questionId: id, optionKey: option.optionKey, content: option.content as Prisma.InputJsonValue, displayOrder: option.displayOrder })) });
      }
      await tx.questionAnswer.upsert({ where: { tenantId_questionId: { tenantId, questionId: id } }, create: { tenantId, questionId: id, answerKey: nextAnswer as Prisma.InputJsonValue, explanation: dto.explanation as Prisma.InputJsonValue | undefined, markingScheme: dto.markingScheme as Prisma.InputJsonValue | undefined }, update: { answerKey: nextAnswer as Prisma.InputJsonValue, explanation: dto.explanation as Prisma.InputJsonValue | null | undefined, markingScheme: dto.markingScheme as Prisma.InputJsonValue | null | undefined } });
      if (dto.tags) await this.replaceTags(tx, tenantId, id, dto.tags);
      return tx.question.findFirstOrThrow({ where: { tenantId, id }, select: { id: true } });
    });
    return this.get(tenantId, updated.id);
  }

  async duplicate(tenantId: string, userId: string, id: string) {
    const source = await this.get(tenantId, id);
    const answer = await this.getAnswer(tenantId, id);
    const copyCode = `${source.code.slice(0, 36)}-COPY-${Date.now().toString(36).toUpperCase()}`.slice(0, 48);
    const dto: CreateQuestionDto = {
      subjectId: source.subjectId, topicId: source.topicId ?? undefined, code: copyCode,
      type: source.type, difficulty: source.difficulty, stem: source.stem as Record<string, unknown>,
      explanation: source.explanation as Record<string, unknown> | undefined,
      options: source.options.map(option => ({ optionKey: option.optionKey, content: option.content as Record<string, unknown>, displayOrder: option.displayOrder })),
      answerKey: answer.answerKey as Record<string, unknown>,
      markingScheme: answer.markingScheme as Record<string, unknown> | undefined,
      tags: source.tags.map(item => item.tag.name),
    };
    return this.create(tenantId, userId, dto);
  }

  async submitForReview(tenantId: string, id: string) {
    const question = await this.requireEditable(tenantId, id);
    if (!['DRAFT', 'REJECTED'].includes(question.status)) throw new ConflictException('Only draft or rejected questions can be submitted');
    return this.prisma.question.update({ where: { id }, data: { status: 'PENDING_REVIEW' } });
  }

  async review(tenantId: string, reviewerUserId: string, id: string, dto: ReviewQuestionDto) {
    const question = await this.prisma.question.findFirst({ where: { tenantId, id, status: 'PENDING_REVIEW' } });
    if (!question) throw new NotFoundException('Question awaiting review not found');
    return this.prisma.$transaction(async tx => {
      const review = await tx.questionReview.create({ data: { tenantId, questionId: id, reviewerUserId, decision: dto.decision, comments: dto.comments?.trim() || null } });
      await tx.question.update({ where: { id }, data: { status: dto.decision === QuestionReviewDecision.APPROVED ? QuestionStatus.APPROVED : QuestionStatus.REJECTED } });
      return review;
    });
  }

  getAnswer(tenantId: string, id: string) {
    return this.prisma.questionAnswer.findFirst({ where: { tenantId, questionId: id }, select: { answerKey: true, explanation: true, markingScheme: true, updatedAt: true } }).then(answer => {
      if (!answer) throw new NotFoundException('Question answer not found');
      return answer;
    });
  }

  async versions(tenantId: string, id: string) {
    await this.get(tenantId, id);
    return this.prisma.questionVersion.findMany({ where: { tenantId, questionId: id }, orderBy: { version: 'desc' }, select: { id: true, version: true, snapshot: true, createdByUserId: true, createdAt: true } });
  }

  async reviews(tenantId: string, id: string) {
    await this.get(tenantId, id);
    return this.prisma.questionReview.findMany({ where: { tenantId, questionId: id }, orderBy: { createdAt: 'desc' } });
  }

  async addAsset(tenantId: string, id: string, dto: CreateQuestionAssetDto) {
    await this.get(tenantId, id);
    if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(dto.mimeType)) throw new BadRequestException('Only PNG, JPEG, WebP and PDF assets are supported');
    if (dto.storageKey.startsWith('/') || dto.storageKey.includes('..')) throw new BadRequestException('Invalid asset storage key');
    return this.prisma.questionAsset.create({ data: { tenantId, questionId: id, ...dto } });
  }

  async archive(tenantId: string, id: string) {
    await this.get(tenantId, id);
    return this.prisma.question.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }

  private async requireEditable(tenantId: string, id: string) {
    const item = await this.prisma.question.findFirst({ where: { tenantId, id, status: { in: ['DRAFT', 'REJECTED'] } } });
    if (!item) throw new NotFoundException('Editable question not found');
    return item;
  }
  private async assertReferences(tenantId: string, subjectId: string, topicId?: string) {
    const subject = await this.prisma.subject.findFirst({ where: { tenantId, id: subjectId, status: 'ACTIVE' }, select: { id: true } });
    if (!subject) throw new NotFoundException('Subject not found in this workspace');
    if (topicId) {
      const topic = await this.prisma.topic.findFirst({ where: { tenantId, id: topicId, subjectId, status: 'ACTIVE' }, select: { id: true } });
      if (!topic) throw new NotFoundException('Topic not found under the selected subject');
    }
  }
  private validateContent(type: QuestionType, options: Array<{ optionKey: string }>, answerKey: Record<string, unknown>) {
    if (!answerKey || typeof answerKey !== 'object' || Array.isArray(answerKey)) throw new BadRequestException('Answer key must be an object');
    if ([QuestionType.MCQ_SINGLE, QuestionType.MCQ_MULTIPLE].includes(type)) {
      if (options.length < 2) throw new BadRequestException('Multiple-choice questions require at least two options');
      const keys = new Set(options.map(option => option.optionKey));
      const correct = answerKey.correctOptionKeys;
      if (!Array.isArray(correct) || !correct.length || correct.some(key => typeof key !== 'string' || !keys.has(key))) throw new BadRequestException('Select valid correct option keys');
      if (type === QuestionType.MCQ_SINGLE && correct.length !== 1) throw new BadRequestException('Single-choice questions require exactly one correct option');
    }
    if (type === QuestionType.TRUE_FALSE && typeof answerKey.value !== 'boolean') throw new BadRequestException('True/false questions require a boolean answer');
    if (!Object.keys(answerKey).length) throw new BadRequestException('Answer key cannot be empty');
  }
  private async replaceTags(tx: Prisma.TransactionClient, tenantId: string, questionId: string, names: string[]) {
    await tx.questionTagAssignment.deleteMany({ where: { tenantId, questionId } });
    const normalized = [...new Set(names.map(name => name.trim().toLowerCase()).filter(Boolean))];
    for (const name of normalized) {
      const tag = await tx.questionTag.upsert({ where: { tenantId_name: { tenantId, name } }, create: { tenantId, name }, update: {} });
      await tx.questionTagAssignment.create({ data: { tenantId, questionId, tagId: tag.id } });
    }
  }
  private snapshot(dto: CreateQuestionDto) {
    return { code: dto.code, type: dto.type, difficulty: dto.difficulty ?? 'MEDIUM', stem: dto.stem, explanation: dto.explanation ?? null, options: dto.options ?? [], answerKey: dto.answerKey, markingScheme: dto.markingScheme ?? null, tags: dto.tags ?? [] };
  }
  private isUnique(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002'; }
}
