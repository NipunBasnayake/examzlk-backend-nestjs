import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ExamAttemptStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export function presentStudentQuestion(item: { id: string; marks: number; sectionTitle: string | null; questionSnapshot: Prisma.JsonValue }) {
  return { id: item.id, marks: item.marks, sectionTitle: item.sectionTitle, question: item.questionSnapshot };
}

@Injectable()
export class StudentExamService {
  constructor(private readonly prisma: PrismaService) {}

  private async student(tenantId: string, membershipId: string) {
    const student = await this.prisma.studentProfile.findFirst({
      where: { tenantId, membershipId, status: 'ACTIVE' },
      include: { enrollments: { where: { status: 'ACTIVE' }, select: { classId: true, academicYear: true, status: true } } },
    });
    if (!student) throw new NotFoundException('An active student profile is required');
    return student;
  }

  async dashboard(tenantId: string, membershipId: string) {
    const student = await this.student(tenantId, membershipId);
    const classIds = [...new Set(student.enrollments.map(item => item.classId))];
    if (!classIds.length) return { items: [], activeAttempts: [] };
    const now = new Date();
    const sessions = await this.prisma.examinationSession.findMany({
      where: { tenantId, status: 'SCHEDULED', endsAt: { gt: now }, paper: { is: { status: 'READY' } }, examinationSubject: {
        examination: { status: 'SCHEDULED', classes: { some: { tenantId, classId: { in: classIds } } } },
      } },
      include: { paper: { include: { _count: { select: { questions: true } } } }, examinationSubject: { include: {
        subject: { select: { id: true, code: true, name: true } },
        examination: { include: { classes: { select: { classId: true } } } },
      } } },
      orderBy: { startsAt: 'asc' }, take: 100,
    });
    const items = sessions.filter(session => session.examinationSubject.examination.classes.some(link => classIds.includes(link.classId)))
      .map(session => {
        const enrollment = student.enrollments.find(e => session.examinationSubject.examination.classes.some(c => c.classId === e.classId) && e.academicYear === session.examinationSubject.examination.academicYear);
        const paper = session.paper;
        return {
          id: session.id, startsAt: session.startsAt, endsAt: session.endsAt, venue: session.venue,
          instructions: session.instructions, subject: session.examinationSubject.subject,
          examination: { id: session.examinationSubject.examination.id, title: session.examinationSubject.examination.title, academicYear: session.examinationSubject.examination.academicYear },
          paper: paper ? { id: paper.id, title: paper.title, durationMinutes: paper.durationMinutes, questionCount: paper._count.questions } : null,
          canStart: Boolean(enrollment && paper && session.startsAt <= now && session.endsAt > now),
        };
      });
    const activeAttempts = await this.prisma.examAttempt.findMany({
      where: { tenantId, studentProfileId: student.id, status: ExamAttemptStatus.IN_PROGRESS, expiresAt: { gt: now } },
      select: { id: true, examinationSessionId: true, expiresAt: true, startedAt: true },
      orderBy: { startedAt: 'desc' },
    });
    return { items, activeAttempts };
  }

  async start(tenantId: string, membershipId: string, sessionId: string) {
    const student = await this.student(tenantId, membershipId);
    const now = new Date();
    const session = await this.prisma.examinationSession.findFirst({
      where: { tenantId, id: sessionId, status: 'SCHEDULED', startsAt: { lte: now }, endsAt: { gt: now }, paper: { is: { status: 'READY' } }, examinationSubject: { examination: { status: 'SCHEDULED' } } },
      include: { paper: { include: { questions: { orderBy: { displayOrder: 'asc' } } } }, examinationSubject: { include: { examination: { include: { classes: true } } } } },
    });
    if (!session) throw new NotFoundException('This examination session is not currently available');
    const eligible = student.enrollments.some(e => e.academicYear === session.examinationSubject.examination.academicYear && session.examinationSubject.examination.classes.some(c => c.classId === e.classId));
    if (!eligible) throw new NotFoundException('You are not enrolled in a class assigned to this examination');
    const paper = session.paper;
    if (!paper || !paper.questions.length) throw new ConflictException('The examination session has no published paper assigned');
    const existing = await this.prisma.examAttempt.findFirst({ where: { tenantId, studentProfileId: student.id, examinationSessionId: session.id } });
    if (existing) {
      if (existing.status === ExamAttemptStatus.IN_PROGRESS && existing.expiresAt > now) return this.getAttempt(tenantId, membershipId, existing.id);
      if (existing.status === ExamAttemptStatus.SUBMITTED) throw new ConflictException('This examination has already been submitted');
      throw new ConflictException('The examination attempt has expired');
    }
    const expiresAt = new Date(Math.min(now.getTime() + paper.durationMinutes * 60_000, session.endsAt.getTime()));
    try {
      const attempt = await this.prisma.examAttempt.create({ data: { tenantId, studentProfileId: student.id, examinationSessionId: session.id, paperId: paper.id, startedAt: now, expiresAt } });
      return this.getAttempt(tenantId, membershipId, attempt.id);
    } catch (error) {
      if (this.isUnique(error)) {
        // A concurrent start may have won the unique constraint. Recover that
        // attempt instead of making the second request appear to fail.
        const concurrent = await this.prisma.examAttempt.findFirst({
          where: { tenantId, studentProfileId: student.id, examinationSessionId: session.id },
        });
        if (concurrent?.status === ExamAttemptStatus.IN_PROGRESS && concurrent.expiresAt > new Date()) {
          return this.getAttempt(tenantId, membershipId, concurrent.id);
        }
        if (concurrent?.status === ExamAttemptStatus.SUBMITTED) {
          throw new ConflictException('This examination has already been submitted');
        }
        throw new ConflictException('The examination attempt has expired');
      }
      throw error;
    }
  }

  async getAttempt(tenantId: string, membershipId: string, attemptId: string) {
    const student = await this.student(tenantId, membershipId);
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { tenantId, id: attemptId, studentProfileId: student.id },
      include: { paper: { include: { questions: { orderBy: { displayOrder: 'asc' } } } }, answers: true },
    });
    if (!attempt) throw new NotFoundException('Examination attempt not found');
    if (attempt.status === ExamAttemptStatus.IN_PROGRESS && attempt.expiresAt <= new Date()) {
      await this.prisma.examAttempt.updateMany({ where: { tenantId, id: attempt.id, status: ExamAttemptStatus.IN_PROGRESS }, data: { status: ExamAttemptStatus.EXPIRED } });
      attempt.status = ExamAttemptStatus.EXPIRED;
    }
    return {
      id: attempt.id, status: attempt.status, startedAt: attempt.startedAt, expiresAt: attempt.expiresAt, submittedAt: attempt.submittedAt, serverTime: new Date(),
      paper: { id: attempt.paper.id, title: attempt.paper.title, instructions: attempt.paper.instructions, durationMinutes: attempt.paper.durationMinutes },
      questions: attempt.paper.questions.map(presentStudentQuestion),
      answers: attempt.answers.map(answer => ({ questionId: answer.questionId, answer: answer.answer, savedAt: answer.savedAt })),
    };
  }

  async saveAnswer(tenantId: string, membershipId: string, attemptId: string, questionId: string, answer: Record<string, unknown>) {
    const student = await this.student(tenantId, membershipId);
    return this.prisma.$transaction(async (tx) => {
      // Serialize answer writes against submission by locking the attempt row.
      // A write that waits behind submission will observe the submitted state.
      const attempts = await tx.$queryRaw<Array<{
        id: string;
        status: ExamAttemptStatus;
        expiresAt: Date;
        paperId: string;
      }>>(Prisma.sql`SELECT "id", "status", "expiresAt", "paperId"
        FROM "ExamAttempt"
        WHERE "tenantId" = ${tenantId}::uuid
          AND "id" = ${attemptId}::uuid
          AND "studentProfileId" = ${student.id}::uuid
        FOR UPDATE`);
      const attempt = attempts[0];
      if (!attempt) throw new NotFoundException('Examination attempt not found');
      const now = new Date();
      if (attempt.status !== ExamAttemptStatus.IN_PROGRESS || attempt.expiresAt <= now) {
        throw new ConflictException('This examination attempt is no longer accepting answers');
      }
      const question = await tx.paperQuestion.findFirst({
        where: { tenantId, paperId: attempt.paperId, questionId },
        select: { id: true },
      });
      if (!question) throw new NotFoundException('Question is not part of this examination');
      const saved = await tx.examAttemptAnswer.upsert({
        where: { tenantId_attemptId_questionId: { tenantId, attemptId, questionId } },
        create: { tenantId, attemptId, questionId, answer: answer as Prisma.InputJsonValue },
        update: { answer: answer as Prisma.InputJsonValue },
        select: { questionId: true, savedAt: true },
      });
      return { saved: true, questionId: saved.questionId, savedAt: saved.savedAt, serverTime: now };
    });
  }

  async submit(tenantId: string, membershipId: string, attemptId: string) {
    const student = await this.student(tenantId, membershipId);
    const attempt = await this.prisma.examAttempt.findFirst({ where: { tenantId, id: attemptId, studentProfileId: student.id } });
    if (!attempt) throw new NotFoundException('Examination attempt not found');
    if (attempt.status === ExamAttemptStatus.SUBMITTED) return { id: attempt.id, status: attempt.status, submittedAt: attempt.submittedAt };
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) throw new ConflictException('This attempt cannot be submitted');
    const now = new Date();
    if (attempt.expiresAt <= now) {
      await this.prisma.examAttempt.updateMany({ where: { tenantId, id: attempt.id, status: ExamAttemptStatus.IN_PROGRESS }, data: { status: ExamAttemptStatus.EXPIRED } });
      throw new ConflictException('The examination time has expired');
    }
    const result = await this.prisma.examAttempt.updateMany({
      where: { tenantId, id: attempt.id, studentProfileId: student.id, status: ExamAttemptStatus.IN_PROGRESS, expiresAt: { gt: now } },
      data: { status: ExamAttemptStatus.SUBMITTED, submittedAt: now },
    });
    if (!result.count) {
      const current = await this.prisma.examAttempt.findFirst({ where: { tenantId, id: attempt.id, studentProfileId: student.id } });
      if (current?.status === ExamAttemptStatus.SUBMITTED) return { id: current.id, status: current.status, submittedAt: current.submittedAt };
      throw new ConflictException('The examination attempt could not be submitted');
    }
    return { id: attempt.id, status: ExamAttemptStatus.SUBMITTED, submittedAt: now };
  }

  private isUnique(error: unknown) {
    return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002';
  }
}