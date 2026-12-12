import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PaperStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { AddPaperQuestionsDto, CreatePaperDto, PaperListQueryDto, ReorderPaperQuestionsDto, UpdatePaperDto } from './paper.dto';

const paperInclude = {
  subject: { select: { id: true, code: true, name: true } },
  questions: { orderBy: { displayOrder: 'asc' as const }, select: { id: true, questionId: true, displayOrder: true, marks: true, sectionTitle: true, sourceQuestionVersion: true, questionSnapshot: true, createdAt: true } },
};

@Injectable()
export class PaperService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: PaperListQueryDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const where: Prisma.PaperWhereInput = {
      tenantId,
      status: query.status ?? { not: 'ARCHIVED' },
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.q ? { title: { contains: query.q.trim(), mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.paper.findMany({ where, include: paperInclude, orderBy: { updatedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.paper.count({ where }),
    ]);
    return { items: rows.map(row => this.present(row)), page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async get(tenantId: string, id: string) {
    const paper = await this.prisma.paper.findFirst({ where: { tenantId, id, status: { not: 'ARCHIVED' } }, include: paperInclude });
    if (!paper) throw new NotFoundException('Paper not found');
    return this.present(paper);
  }

  async create(tenantId: string, userId: string, dto: CreatePaperDto) {
    const subject = await this.prisma.subject.findFirst({ where: { tenantId, id: dto.subjectId, status: 'ACTIVE' }, select: { id: true } });
    if (!subject) throw new NotFoundException('Subject is not available in this workspace');
    const paper = await this.prisma.paper.create({ data: {
      tenantId, subjectId: dto.subjectId, title: dto.title.trim(), academicYear: dto.academicYear,
      durationMinutes: dto.durationMinutes, instructions: dto.instructions?.trim() || null, createdByUserId: userId,
    } });
    return this.get(tenantId, paper.id);
  }

  async update(tenantId: string, id: string, dto: UpdatePaperDto) {
    const current = await this.requireDraft(tenantId, id);
    if (dto.subjectId && dto.subjectId !== current.subjectId) {
      const [subject, count] = await Promise.all([
        this.prisma.subject.findFirst({ where: { tenantId, id: dto.subjectId, status: 'ACTIVE' }, select: { id: true } }),
        this.prisma.paperQuestion.count({ where: { tenantId, paperId: id } }),
      ]);
      if (!subject) throw new NotFoundException('Subject is not available in this workspace');
      if (count) throw new ConflictException('Remove all questions before changing the paper subject');
    }
    await this.prisma.paper.update({ where: { id }, data: {
      subjectId: dto.subjectId, title: dto.title?.trim(), academicYear: dto.academicYear,
      durationMinutes: dto.durationMinutes,
      instructions: dto.instructions === undefined ? undefined : dto.instructions?.trim() || null,
    } });
    return this.get(tenantId, id);
  }

  async addQuestions(tenantId: string, paperId: string, dto: AddPaperQuestionsDto) {
    const paper = await this.requireDraft(tenantId, paperId);
    if (!dto.questions.length) throw new BadRequestException('Select at least one question');
    const ids = dto.questions.map(item => item.questionId);
    const questions = await this.prisma.question.findMany({
      where: { tenantId, subjectId: paper.subjectId, id: { in: ids }, status: 'APPROVED' },
      include: { options: { orderBy: { displayOrder: 'asc' } } },
    });
    if (questions.length !== ids.length) throw new BadRequestException('Only approved questions from this paper subject can be added');
    const existing = await this.prisma.paperQuestion.count({ where: { tenantId, paperId } });
    if (existing + dto.questions.length > 100) throw new BadRequestException('A paper can contain at most 100 questions');
    const questionMap = new Map(questions.map(question => [question.id, question]));
    try {
      await this.prisma.$transaction(async tx => {
        await tx.paperQuestion.createMany({ data: dto.questions.map((item, index) => {
          const question = questionMap.get(item.questionId)!;
          return {
            tenantId, paperId, questionId: item.questionId, marks: item.marks,
            sectionTitle: item.sectionTitle?.trim() || null, displayOrder: existing + index,
            sourceQuestionVersion: question.version,
            questionSnapshot: {
              code: question.code, type: question.type, difficulty: question.difficulty,
              stem: question.stem, options: question.options.map(option => ({ optionKey: option.optionKey, content: option.content, displayOrder: option.displayOrder })),
            } as Prisma.InputJsonValue,
          };
        }) });
      });
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('One or more questions are already in this paper');
      throw error;
    }
    return this.get(tenantId, paperId);
  }

  async removeQuestion(tenantId: string, paperId: string, itemId: string) {
    await this.requireDraft(tenantId, paperId);
    const result = await this.prisma.paperQuestion.deleteMany({ where: { tenantId, paperId, id: itemId } });
    if (!result.count) throw new NotFoundException('Paper question not found');
    const rows = await this.prisma.paperQuestion.findMany({ where: { tenantId, paperId }, orderBy: { displayOrder: 'asc' }, select: { id: true } });
    await this.prisma.$transaction(rows.map((row, index) => this.prisma.paperQuestion.updateMany({ where: { tenantId, paperId, id: row.id }, data: { displayOrder: index } })));
    return this.get(tenantId, paperId);
  }

  async updateQuestion(tenantId: string, paperId: string, itemId: string, dto: { marks?: number; sectionTitle?: string | null }) {
    await this.requireDraft(tenantId, paperId);
    const result = await this.prisma.paperQuestion.updateMany({
      where: { tenantId, paperId, id: itemId },
      data: { marks: dto.marks, sectionTitle: dto.sectionTitle === undefined ? undefined : dto.sectionTitle?.trim() || null },
    });
    if (!result.count) throw new NotFoundException('Paper question not found');
    return this.get(tenantId, paperId);
  }

  async reorder(tenantId: string, paperId: string, dto: ReorderPaperQuestionsDto) {
    await this.requireDraft(tenantId, paperId);
    const current = await this.prisma.paperQuestion.findMany({ where: { tenantId, paperId }, select: { id: true } });
    if (current.length !== dto.items.length || new Set(dto.items.map(item => item.id)).size !== current.length || new Set(dto.items.map(item => item.displayOrder)).size !== current.length || dto.items.some(item => item.displayOrder >= current.length) || current.some(row => !dto.items.some(item => item.id === row.id))) {
      throw new BadRequestException('Reorder payload must contain every paper question exactly once');
    }
    await this.prisma.$transaction(dto.items.map(item => this.prisma.paperQuestion.updateMany({
      where: { tenantId, paperId, id: item.id }, data: { displayOrder: item.displayOrder },
    })));
    return this.get(tenantId, paperId);
  }

  async validate(tenantId: string, id: string) {
    const paper = await this.get(tenantId, id);
    const issues: string[] = [];
    if (!paper.questions.length) issues.push('Add at least one approved question.');
    if (paper.questions.length > 100) issues.push('A paper cannot contain more than 100 questions.');
    if (paper.totalMarks <= 0) issues.push('The total marks must be greater than zero.');
    if (paper.durationMinutes < 1 || paper.durationMinutes > 1440) issues.push('The duration must be between 1 and 1440 minutes.');
    return { valid: issues.length === 0, issues, questionCount: paper.questions.length, totalMarks: paper.totalMarks, durationMinutes: paper.durationMinutes };
  }

  async publish(tenantId: string, id: string) {
    await this.requireDraft(tenantId, id);
    const result = await this.validate(tenantId, id);
    if (!result.valid) throw new BadRequestException({ message: 'Paper validation failed', issues: result.issues });
    await this.prisma.paper.update({ where: { id }, data: { status: PaperStatus.READY, publishedAt: new Date() } });
    return this.get(tenantId, id);
  }

  async duplicate(tenantId: string, userId: string, id: string) {
    const source = await this.get(tenantId, id);
    const created = await this.prisma.$transaction(async tx => {
      const paper = await tx.paper.create({ data: {
        tenantId, subjectId: source.subjectId, title: (source.title + ' (Copy)').slice(0, 160),
        academicYear: source.academicYear, durationMinutes: source.durationMinutes,
        instructions: source.instructions, createdByUserId: userId,
      } });
      if (source.questions.length) await tx.paperQuestion.createMany({ data: source.questions.map(item => ({
        tenantId, paperId: paper.id, questionId: item.questionId, displayOrder: item.displayOrder,
        marks: item.marks, sectionTitle: item.sectionTitle, sourceQuestionVersion: item.sourceQuestionVersion,
        questionSnapshot: item.questionSnapshot as Prisma.InputJsonValue,
      })) });
      return paper;
    });
    return this.get(tenantId, created.id);
  }

  async archive(tenantId: string, id: string) {
    await this.get(tenantId, id);
    return this.prisma.paper.update({ where: { id }, data: { status: PaperStatus.ARCHIVED } });
  }

  private async requireDraft(tenantId: string, id: string) {
    const paper = await this.prisma.paper.findFirst({ where: { tenantId, id, status: PaperStatus.DRAFT } });
    if (!paper) throw new ConflictException('Paper is not an editable draft');
    return paper;
  }

  private present<T extends { questions: Array<{ marks: number }> }>(paper: T) {
    const questions = paper.questions;
    return { ...paper, questions, questionCount: questions.length, totalMarks: questions.reduce((sum, item) => sum + item.marks, 0) };
  }

  private isUnique(error: unknown) {
    return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002';
  }
}
