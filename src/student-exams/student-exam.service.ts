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
      where: { tenantId, status: 'SCHEDULED', endsAt: { gt: now }, examinationSubject: {
        examination: { status: 'SCHEDULED', classes: { some: { tenantId, classId: { in: classIds } } } },
      } },
      include: { examinationSubject: { include: {
        subject: { select: { id: true, code: true, name: true } },
        examination: { include: { classes: { select: { classId: true } } } },
      } } },
      orderBy: { startsAt: 'asc' }, take: 100,
    });
    const subjectIds = [...new Set(sessions.map(s => s.examinationSubject.subjectId))];
    const years = [...new Set(student.enrollments.map(e => e.academicYear))];
    const papers = await this.prisma.paper.findMany({
      where: { tenantId, subjectId: { in: subjectIds }, academicYear: { in: years }, status: 'READY' },
      include: { _count: { select: { questions: true } } },
      orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
    });
    const items = sessions.filter(session => session.examinationSubject.examination.classes.some(link => classIds.includes(link.classId)))
      .map(session => {
        const enrollment = student.enrollments.find(e => session.examinationSubject.examination.classes.some(c => c.classId === e.classId) && e.academicYear === session.examinationSubject.examination.academicYear);
        const paper = papers.find(p => p.subjectId === session.examinationSubject.subjectId && p.academicYear === session.examinationSubject.examination.academicYear);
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
      where: { tenantId, id: sessionId, status: 'SCHEDULED', startsAt: { lte: now }, endsAt: { gt: now }, examinationSubject: { examination: { status: 'SCHEDULED' } } },
      include: { examinationSubject: { include: { examination: { include: { classes: true } } } } },
    });
    if (!session) throw new NotFoundException('This examination session is not currently available');
    const eligible = student.enrollments.some(e => e.academicYear === session.examinationSubject.examination.academicYear && session.examinationSubject.examination.classes.some(c => c.classId === e.classId));
    if (!eligible) throw new NotFoundException('You are not enrolled in a class assigned to this examination');
    const paper = await this.prisma.paper.findFirst({
      where: { tenantId, subjectId: session.examinationSubject.subjectId, academicYear: session.examinationSubject.examination.academicYear, status: 'READY' },
      include: { questions: { orderBy: { displayOrder: 'asc' } } },
      orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
    });
    if (!paper || !paper.questions.length) throw new ConflictException('The examination paper is not published yet');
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
      if (this.isUnique(error)) throw new ConflictException('An attempt already exists for this examination session');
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
    const attempt = await this.prisma.examAttempt.findFirst({ where: { tenantId, id: attemptId, studentProfileId: student.id } });
    if (!attempt) throw new NotFoundException('Examination attempt not found');
    const now = new Date();
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS || attempt.expiresAt <= now) {
      if (attempt.status === ExamAttemptStatus.IN_PROGRESS) await this.prisma.examAttempt.updateMany({ where: { tenantId, id: attempt.id, status: ExamAttemptStatus.IN_PROGRESS }, data: { status: ExamAttemptStatus.EXPIRED } });
      throw new ConflictException('This examination attempt is no longer accepting answers');
    }
    const question = await this.prisma.paperQuestion.findFirst({ where: { tenantId, paperId: attempt.paperId, questionId }, select: { id: true } });
    if (!question) throw new NotFoundException('Question is not part of this examination');
    const saved = await this.prisma.examAttemptAnswer.upsert({
      where: { tenantId_attemptId_questionId: { tenantId, attemptId, questionId } },
      create: { tenantId, attemptId, questionId, answer: answer as Prisma.InputJsonValue },
      update: { answer: answer as Prisma.InputJsonValue },
      select: { questionId: true, savedAt: true },
    });
    return { saved: true, questionId: saved.questionId, savedAt: saved.savedAt, serverTime: now };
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