import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ExaminationStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { ConfigureExaminationDto, CreateExaminationDto, CreateSessionDto, UpdateExaminationDto, UpdateSessionDto } from './examination.dto';

const includeDetails = { subjects: { include: { subject: { select: { id: true, code: true, name: true } }, sessions: { orderBy: { startsAt: 'asc' as const } } }, orderBy: { displayOrder: 'asc' as const } }, classes: { include: { academicClass: { select: { id: true, code: true, name: true, academicYear: true } } } } };

@Injectable()
export class ExaminationService {
  constructor(private readonly prisma: PrismaService) {}

  list(tenantId: string, filters: { q?: string; status?: ExaminationStatus; year?: number }) {
    return this.prisma.examination.findMany({
      where: { tenantId, status: { not: 'ARCHIVED' }, ...(filters.status ? { status: filters.status } : {}), ...(filters.year ? { academicYear: filters.year } : {}), ...(filters.q ? { title: { contains: filters.q, mode: 'insensitive' } } : {}) },
      include: includeDetails, orderBy: [{ academicYear: 'desc' }, { createdAt: 'desc' }], take: 100,
    });
  }
  async get(tenantId: string, id: string) {
    const item = await this.prisma.examination.findFirst({ where: { tenantId, id, status: { not: 'ARCHIVED' } }, include: includeDetails });
    if (!item) throw new NotFoundException('Examination not found');
    return item;
  }
  async create(tenantId: string, dto: CreateExaminationDto) {
    this.validateSubjects(dto.subjects);
    if (!dto.classIds.length) throw new BadRequestException('Select at least one class');
    await this.assertReferences(tenantId, dto.subjects.map(s => s.subjectId), dto.classIds);
    try {
      const created = await this.prisma.$transaction(async tx => {
        const examination = await tx.examination.create({ data: { tenantId, title: dto.title.trim(), type: dto.type, academicYear: dto.academicYear, term: dto.term?.trim() || null, description: dto.description?.trim() || null } });
        await tx.examinationSubject.createMany({ data: dto.subjects.map((s, displayOrder) => ({ tenantId, examinationId: examination.id, subjectId: s.subjectId, maxMarks: s.maxMarks, passMarks: s.passMarks, durationMinutes: s.durationMinutes, displayOrder })) });
        await tx.examinationClass.createMany({ data: dto.classIds.map(classId => ({ tenantId, examinationId: examination.id, classId })) });
        return examination;
      });
      return this.get(tenantId, created.id);
    } catch (error) { if (this.isUnique(error)) throw new ConflictException('A duplicate subject was selected'); throw error; }
  }
  async update(tenantId: string, id: string, dto: UpdateExaminationDto) {
    await this.requireEditable(tenantId, id);
    await this.prisma.examination.update({ where: { id }, data: { title: dto.title?.trim(), type: dto.type, academicYear: dto.academicYear, term: dto.term === undefined ? undefined : dto.term.trim() || null, description: dto.description === undefined ? undefined : dto.description.trim() || null } });
    return this.get(tenantId, id);
  }
  async configure(tenantId: string, id: string, dto: ConfigureExaminationDto) {
    await this.requireEditable(tenantId, id);
    this.validateSubjects(dto.subjects);
    await this.assertReferences(tenantId, dto.subjects.map(s => s.subjectId), dto.classIds);
    if (!dto.classIds.length) throw new BadRequestException('Select at least one class');
    const [existingSubjects, anySessions] = await Promise.all([
      this.prisma.examinationSubject.findMany({ where: { tenantId, examinationId: id }, select: { id: true, subjectId: true } }),
      this.prisma.examinationSession.count({ where: { tenantId, examinationSubject: { examinationId: id } } }),
    ]);
    const incomingIds = new Set(dto.subjects.map(s => s.subjectId));
    if (anySessions && existingSubjects.some(s => !incomingIds.has(s.subjectId))) {
      throw new ConflictException('Cancel scheduled sessions before removing their subjects');
    }
    await this.prisma.$transaction(async tx => {
      for (const [displayOrder, subject] of dto.subjects.entries()) {
        const existing = existingSubjects.find(item => item.subjectId === subject.subjectId);
        if (existing) {
          await tx.examinationSubject.update({ where: { id: existing.id }, data: { maxMarks: subject.maxMarks, passMarks: subject.passMarks, durationMinutes: subject.durationMinutes, displayOrder } });
        } else {
          await tx.examinationSubject.create({ data: { tenantId, examinationId: id, subjectId: subject.subjectId, maxMarks: subject.maxMarks, passMarks: subject.passMarks, durationMinutes: subject.durationMinutes, displayOrder } });
        }
      }
      const removed = existingSubjects.filter(s => !incomingIds.has(s.subjectId));
      if (removed.length) await tx.examinationSubject.deleteMany({ where: { tenantId, id: { in: removed.map(s => s.id) } } });
      await tx.examinationClass.deleteMany({ where: { tenantId, examinationId: id } });
      if (dto.classIds.length) await tx.examinationClass.createMany({ data: dto.classIds.map(classId => ({ tenantId, examinationId: id, classId })) });
    });
    return this.get(tenantId, id);
  }
  async archive(tenantId: string, id: string) {
    await this.requireEditable(tenantId, id);
    const scheduled = await this.prisma.examinationSession.count({ where: { tenantId, examinationSubject: { examinationId: id }, status: 'SCHEDULED' } });
    if (scheduled) throw new ConflictException('Cancel scheduled sessions before archiving this examination');
    return this.prisma.examination.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }
  async createSession(tenantId: string, examinationId: string, dto: CreateSessionDto) {
    const examination = await this.requireEditable(tenantId, examinationId);
    const subject = await this.prisma.examinationSubject.findFirst({ where: { id: dto.examinationSubjectId, tenantId, examinationId } });
    if (!subject) throw new NotFoundException('Examination subject not found');
    let paperId: string | null = null;
    if (dto.paperId) {
      const paper = await this.prisma.paper.findFirst({ where: { tenantId, id: dto.paperId, subjectId: subject.subjectId, academicYear: examination.academicYear, status: 'READY' }, select: { id: true } });
      if (!paper) throw new BadRequestException('Select a published paper for this examination subject and academic year');
      paperId = paper.id;
    }
    const startsAt = new Date(dto.startsAt), endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) throw new BadRequestException('Session end must be after its start');
    const clash = dto.venue?.trim() ? await this.prisma.examinationSession.findFirst({ where: { tenantId, venue: dto.venue.trim(), status: 'SCHEDULED', startsAt: { lt: endsAt }, endsAt: { gt: startsAt } } }) : null;
    if (clash) throw new ConflictException('This venue is already booked during the selected time');
    const session = await this.prisma.examinationSession.create({ data: { tenantId, examinationSubjectId: subject.id, paperId, startsAt, endsAt, venue: dto.venue?.trim() || null, instructions: dto.instructions?.trim() || null } });
    await this.prisma.examination.update({ where: { id: examinationId }, data: { status: 'SCHEDULED' } });
    return session;
  }
  async updateSession(tenantId: string, examinationId: string, sessionId: string, dto: UpdateSessionDto) {
    await this.requireEditable(tenantId, examinationId);
    const current = await this.prisma.examinationSession.findFirst({ where: { id: sessionId, tenantId, examinationSubject: { examinationId }, status: 'SCHEDULED' } });
    if (!current) throw new NotFoundException('Scheduled session not found');
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : current.startsAt;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : current.endsAt;
    if (endsAt <= startsAt) throw new BadRequestException('Session end must be after its start');
    const venue = dto.venue === undefined ? current.venue : dto.venue.trim() || null;
    const clash = venue ? await this.prisma.examinationSession.findFirst({ where: { id: { not: sessionId }, tenantId, venue, status: 'SCHEDULED', startsAt: { lt: endsAt }, endsAt: { gt: startsAt } } }) : null;
    if (clash) throw new ConflictException('This venue is already booked during the selected time');
    return this.prisma.examinationSession.update({ where: { id: sessionId }, data: { startsAt, endsAt, venue: dto.venue?.trim(), instructions: dto.instructions?.trim() } });
  }
  async cancelSession(tenantId: string, examinationId: string, sessionId: string) {
    await this.requireEditable(tenantId, examinationId);
    const current = await this.prisma.examinationSession.findFirst({ where: { id: sessionId, tenantId, examinationSubject: { examinationId }, status: 'SCHEDULED' } });
    if (!current) throw new NotFoundException('Scheduled session not found');
    return this.prisma.examinationSession.update({ where: { id: sessionId }, data: { status: 'CANCELLED' } });
  }
  private async requireEditable(tenantId: string, id: string) {
    const item = await this.prisma.examination.findFirst({ where: { tenantId, id, status: { not: 'ARCHIVED' } } });
    if (!item) throw new NotFoundException('Examination not found');
    if (item.status === 'COMPLETED') throw new ConflictException('Completed examinations cannot be changed');
    return item;
  }
  private async assertReferences(tenantId: string, subjectIds: string[], classIds: string[]) {
    const uniqueSubjects = [...new Set(subjectIds)], uniqueClasses = [...new Set(classIds)];
    const [subjects, classes] = await Promise.all([
      this.prisma.subject.count({ where: { tenantId, id: { in: uniqueSubjects }, status: 'ACTIVE' } }),
      this.prisma.academicClass.count({ where: { tenantId, id: { in: uniqueClasses }, status: 'ACTIVE' } }),
    ]);
    if (subjects !== uniqueSubjects.length) throw new NotFoundException('One or more subjects are unavailable in this workspace');
    if (classes !== uniqueClasses.length) throw new NotFoundException('One or more classes are unavailable in this workspace');
  }
  private validateSubjects(subjects: { maxMarks: number; passMarks: number }[]) {
    if (!subjects.length) throw new BadRequestException('Select at least one subject');
    if (subjects.some(s => s.passMarks > s.maxMarks)) throw new BadRequestException('Pass marks cannot exceed maximum marks');
  }
  private isUnique(error: unknown) { return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002'; }
}
