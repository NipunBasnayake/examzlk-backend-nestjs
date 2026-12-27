import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ExamAttemptStatus, ExamResultStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

type JsonRecord = Record<string, unknown>;

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).sort().join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as JsonRecord;
    return '{' + Object.keys(record).sort().map(key => JSON.stringify(key) + ':' + canonical(record[key])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'undefined';
}

function booleanFromOption(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (['true', 'yes', '1', 't'].includes(normalized)) return true;
  if (['false', 'no', '0', 'f'].includes(normalized)) return false;
  return null;
}

function comparableAnswer(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const record = value as JsonRecord;
  if ('selectedOptionKeys' in record) return record.selectedOptionKeys;
  if ('optionKeys' in record) return record.optionKeys;
  if ('selectedOptionKey' in record) return record.selectedOptionKey;
  if ('optionKey' in record) return record.optionKey;
  if ('correctOptionKeys' in record) return record.correctOptionKeys;
  if ('correctOptionKey' in record) return record.correctOptionKey;
  if ('answer' in record) return record.answer;
  if ('value' in record) return record.value;
  return value;
}

@Injectable()
export class MarkingService {
  constructor(private readonly prisma: PrismaService) {}

  async queue(tenantId: string) {
    const attempts = await this.prisma.examAttempt.findMany({
      where: { tenantId, status: ExamAttemptStatus.SUBMITTED },
      include: {
        studentProfile: {
          select: {
            id: true,
            studentNumber: true,
            membership: {
              select: {
                user: {
                  select: {
                    profile: { select: { displayName: true } },
                  },
                },
              },
            },
          },
        },
        paper: { select: { id: true, title: true, questions: { select: { id: true, marks: true, questionId: true, questionSnapshot: true } } } },
        examinationSession: { include: { examinationSubject: { include: { examination: { select: { title: true } }, subject: { select: { name: true } } } } } },
        result: { select: { status: true, totalMarks: true, awardedMarks: true, percentage: true } },
        questionMarks: { select: { questionId: true } },
      },
      orderBy: { submittedAt: 'asc' },
      take: 100,
    });
    return attempts.map(attempt => ({
      id: attempt.id,
      submittedAt: attempt.submittedAt,
      student: { id: attempt.studentProfile.id, studentNumber: attempt.studentProfile.studentNumber, name: attempt.studentProfile.membership.user.profile?.displayName ?? 'Student' },
      examination: attempt.examinationSession.examinationSubject.examination.title,
      subject: attempt.examinationSession.examinationSubject.subject.name,
      paper: attempt.paper.title,
      questionCount: attempt.paper.questions.length,
      markedCount: attempt.questionMarks.length,
      status: attempt.result?.status ?? ExamResultStatus.PENDING_MARKING,
      awardedMarks: attempt.result?.awardedMarks ?? null,
      totalMarks: attempt.result?.totalMarks ?? attempt.paper.questions.reduce((sum, item) => sum + item.marks, 0),
    }));
  }

  async getAttempt(tenantId: string, attemptId: string) {
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { tenantId, id: attemptId, status: ExamAttemptStatus.SUBMITTED },
      include: {
        studentProfile: {
          select: {
            studentNumber: true,
            membership: {
              select: {
                user: {
                  select: {
                    profile: { select: { displayName: true } },
                  },
                },
              },
            },
          },
        },
        paper: { include: { questions: { orderBy: { displayOrder: 'asc' }, select: { questionId: true, marks: true, sectionTitle: true, questionSnapshot: true } } } },
        answers: true,
        questionMarks: true,
        result: true,
        examinationSession: { include: { examinationSubject: { include: { examination: { select: { title: true } }, subject: { select: { name: true } } } } } },
      },
    });
    if (!attempt) throw new NotFoundException('Submitted examination attempt not found');
    const answers = new Map(attempt.answers.map(item => [item.questionId, item.answer]));
    const marks = new Map(attempt.questionMarks.map(item => [item.questionId, item]));
    return {
      id: attempt.id,
      submittedAt: attempt.submittedAt,
      student: { studentNumber: attempt.studentProfile.studentNumber, name: attempt.studentProfile.membership.user.profile?.displayName ?? 'Student' },
      examination: attempt.examinationSession.examinationSubject.examination.title,
      subject: attempt.examinationSession.examinationSubject.subject.name,
      result: attempt.result,
      questions: attempt.paper.questions.map(item => ({
        questionId: item.questionId,
        marks: item.marks,
        sectionTitle: item.sectionTitle,
        question: item.questionSnapshot,
        answer: answers.get(item.questionId) ?? null,
        mark: marks.get(item.questionId) ?? null,
      })),
    };
  }

  async autoGrade(tenantId: string, attemptId: string, markerUserId: string) {
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { tenantId, id: attemptId, status: ExamAttemptStatus.SUBMITTED },
      include: {
        paper: {
          include: {
            questions: {
              include: {
<<<<<<< HEAD
                question: { select: { type: true, answer: { select: { answerKey: true } } } },
=======
                question: {
                  select: {
                    type: true,
                    answer: { select: { answerKey: true } },
                  },
                },
>>>>>>> 6fbb5e6f08de78b3b4f7e396c120b90df50ff9ab
              },
            },
          },
        },
        answers: true,
      },
    });
    if (!attempt) throw new NotFoundException('Submitted examination attempt not found');
    const published = await this.prisma.examResult.findFirst({ where: { tenantId, attemptId, status: ExamResultStatus.PUBLISHED } });
    if (published) throw new ConflictException('Published results cannot be changed');
    const answers = new Map(attempt.answers.map(item => [item.questionId, item.answer]));
    const autoTypes = new Set(['MCQ_SINGLE', 'MCQ_MULTIPLE', 'TRUE_FALSE']);
    await this.prisma.$transaction(async tx => {
      for (const item of attempt.paper.questions) {
        if (!autoTypes.has(item.question.type) || !item.question.answer?.answerKey) continue;
        const rawAnswer = answers.get(item.questionId);
        const submitted = comparableAnswer(rawAnswer);
        const expected = comparableAnswer(item.question.answer.answerKey);
        let correct = false;
        if (item.question.type === 'TRUE_FALSE') {
          const raw = rawAnswer && typeof rawAnswer === 'object' ? rawAnswer as JsonRecord : {};
          const selectedKey = Array.isArray(raw.selectedOptionKeys) ? raw.selectedOptionKeys[0] : undefined;
          const snapshot = item.questionSnapshot && typeof item.questionSnapshot === 'object' ? item.questionSnapshot as JsonRecord : {};
          const options = Array.isArray(snapshot.options) ? snapshot.options as JsonRecord[] : [];
          const selectedOption = options.find(option => option.optionKey === selectedKey);
          const content = selectedOption?.content && typeof selectedOption.content === 'object'
            ? (selectedOption.content as JsonRecord).text
            : selectedOption?.content;
          const booleanAnswer = booleanFromOption(content) ?? booleanFromOption(selectedKey) ?? booleanFromOption(raw.value) ?? booleanFromOption(raw.text);
          const expectedBoolean = item.question.answer.answerKey && typeof item.question.answer.answerKey === 'object'
            ? (item.question.answer.answerKey as JsonRecord).value
            : null;
          correct = typeof expectedBoolean === 'boolean' && booleanAnswer === expectedBoolean;
        } else {
          correct = canonical(submitted) === canonical(expected);
        }
        await tx.examQuestionMark.upsert({
          where: { tenantId_attemptId_questionId: { tenantId, attemptId, questionId: item.questionId } },
          update: { awardedMarks: correct ? item.marks : 0, feedback: null, autoMarked: true, markerUserId, markedAt: new Date() },
          create: { tenantId, attemptId, questionId: item.questionId, awardedMarks: correct ? item.marks : 0, autoMarked: true, markerUserId },
        });
      }
    });
    return this.recalculate(tenantId, attemptId);
  }

  async saveMark(tenantId: string, attemptId: string, questionId: string, markerUserId: string, awardedMarks: number, feedback?: string) {
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { tenantId, id: attemptId, status: ExamAttemptStatus.SUBMITTED },
      include: { paper: { include: { questions: { select: { questionId: true, marks: true } } } } },
    });
    if (!attempt) throw new NotFoundException('Submitted examination attempt not found');
    const question = attempt.paper.questions.find(item => item.questionId === questionId);
    if (!question) throw new NotFoundException('Question is not part of this examination paper');
    const published = await this.prisma.examResult.findFirst({ where: { tenantId, attemptId, status: ExamResultStatus.PUBLISHED } });
    if (published) throw new ConflictException('Published results cannot be changed');
    if (awardedMarks > question.marks) throw new BadRequestException('Awarded marks cannot exceed the question maximum');
    await this.prisma.examQuestionMark.upsert({
      where: { tenantId_attemptId_questionId: { tenantId, attemptId, questionId } },
      update: { awardedMarks, feedback: feedback ?? null, autoMarked: false, markerUserId, markedAt: new Date() },
      create: { tenantId, attemptId, questionId, awardedMarks, feedback, autoMarked: false, markerUserId },
    });
    return this.recalculate(tenantId, attemptId);
  }

  async publish(tenantId: string, attemptId: string) {
    const result = await this.prisma.examResult.findFirst({ where: { tenantId, attemptId } });
    if (!result) throw new NotFoundException('Result has not been calculated');
    if (result.status !== ExamResultStatus.READY) throw new ConflictException('All questions must be marked before publishing');
    return this.prisma.examResult.update({ where: { id: result.id }, data: { status: ExamResultStatus.PUBLISHED, publishedAt: new Date() } });
  }

  async results(tenantId: string) {
    return this.prisma.examResult.findMany({
      where: { tenantId, status: ExamResultStatus.PUBLISHED },
      include: {
        attempt: {
          include: {
            studentProfile: { select: { studentNumber: true } },
            paper: { select: { title: true } },
            examinationSession: {
              include: {
                examinationSubject: {
                  include: {
                    examination: { select: { title: true } },
                    subject: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { publishedAt: 'desc' },
      take: 200,
    });
  }

  async myResults(tenantId: string, membershipId: string) {
    const student = await this.prisma.studentProfile.findFirst({ where: { tenantId, membershipId, status: 'ACTIVE' }, select: { id: true } });
    if (!student) throw new NotFoundException('Active student profile not found');
    return this.prisma.examResult.findMany({
      where: { tenantId, status: ExamResultStatus.PUBLISHED, attempt: { is: { studentProfileId: student.id } } },
      include: {
        attempt: {
          include: {
            paper: { select: { title: true } },
            examinationSession: {
              include: {
                examinationSubject: {
                  include: {
                    examination: { select: { title: true } },
                    subject: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { publishedAt: 'desc' },
    });
  }

  private async recalculate(tenantId: string, attemptId: string) {
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { tenantId, id: attemptId },
      include: { paper: { include: { questions: { select: { questionId: true, marks: true } } } }, questionMarks: true },
    });
    if (!attempt) throw new NotFoundException('Examination attempt not found');
    const totalMarks = attempt.paper.questions.reduce((sum, item) => sum + item.marks, 0);
    const markMap = new Map(attempt.questionMarks.map(item => [item.questionId, item.awardedMarks]));
    const complete = attempt.paper.questions.every(item => markMap.has(item.questionId));
    const awardedMarks = attempt.paper.questions.reduce((sum, item) => sum + (markMap.get(item.questionId) ?? 0), 0);
    const percentage = totalMarks > 0 ? Number(((awardedMarks / totalMarks) * 100).toFixed(2)) : 0;
    return this.prisma.examResult.upsert({
      where: { tenantId_attemptId: { tenantId, attemptId } },
      update: { totalMarks, awardedMarks, percentage, status: complete ? ExamResultStatus.READY : ExamResultStatus.PENDING_MARKING, publishedAt: null },
      create: { tenantId, attemptId, totalMarks, awardedMarks, percentage, status: complete ? ExamResultStatus.READY : ExamResultStatus.PENDING_MARKING },
    });
  }
}
