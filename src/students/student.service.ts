import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AcademicEntityStatus, Prisma, StudentEnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type {
  CreateStudentDto, CreateStudentEnrollmentDto, EligibleStudentMembershipQueryDto, StudentListQueryDto,
  UpdateStudentDto, UpdateStudentEnrollmentDto,
} from './student.dto';

const studentInclude = {
  membership: {
    select: {
      id: true, status: true, joinedAt: true,
      user: { select: { id: true, email: true, phone: true, profile: { select: { displayName: true } } } },
    },
  },
  enrollments: {
    orderBy: [{ academicYear: 'desc' as const }, { createdAt: 'desc' as const }],
    include: { academicClass: { select: { id: true, code: true, name: true, academicYear: true } } },
  },
};

@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: StudentListQueryDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const search = query.q?.trim();
    const where: Prisma.StudentProfileWhereInput = {
      tenantId,
      status: AcademicEntityStatus.ACTIVE,
      ...(search ? {
        OR: [
          { studentNumber: { contains: search, mode: 'insensitive' } },
          { membership: { is: { user: { is: { email: { contains: search, mode: 'insensitive' } } } } } },
          { membership: { is: { user: { is: { profile: { is: { displayName: { contains: search, mode: 'insensitive' } } } } } } } },
        ],
      } : {}),
      ...(query.classId ? {
        enrollments: { some: {
          classId: query.classId,
          status: StudentEnrollmentStatus.ACTIVE,
          ...(query.academicYear ? { academicYear: query.academicYear } : {}),
        } },
      } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.studentProfile.findMany({
        where, include: studentInclude,
        orderBy: [{ studentNumber: 'asc' }],
        skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.studentProfile.count({ where }),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async eligibleMemberships(tenantId: string, query: EligibleStudentMembershipQueryDto) {
    const search = query.q?.trim();
    return this.prisma.tenantMembership.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        tenant: { status: 'ACTIVE' },
        assignments: { some: { status: 'ACTIVE', role: { code: 'STUDENT', status: 'ACTIVE' } } },
        studentProfile: null,
        ...(search ? {
          user: { is: { OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { profile: { is: { displayName: { contains: search, mode: 'insensitive' } } } },
          ] } },
        } : {}),
      },
      select: {
        id: true,
        user: { select: { id: true, email: true, phone: true, profile: { select: { displayName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(50, Math.max(1, query.limit ?? 25)),
    });
  }

  async get(tenantId: string, id: string) {
    const student = await this.prisma.studentProfile.findFirst({
      where: { tenantId, id }, include: studentInclude,
    });
    if (!student) throw new NotFoundException('Student record not found');
    return student;
  }

  async create(tenantId: string, dto: CreateStudentDto) {
    const membership = await this.prisma.tenantMembership.findFirst({
      where: {
        id: dto.membershipId, tenantId, status: 'ACTIVE', tenant: { status: 'ACTIVE' },
        assignments: { some: { status: 'ACTIVE', role: { code: 'STUDENT', status: 'ACTIVE' } } },
      },
      select: { id: true },
    });
    if (!membership) throw new NotFoundException('An active student workspace membership is required');
    try {
      const student = await this.prisma.studentProfile.create({
        data: {
          tenantId, membershipId: membership.id,
          studentNumber: dto.studentNumber.trim().toUpperCase(),
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
          gender: dto.gender?.trim() || null,
          guardianName: dto.guardianName?.trim() || null,
          guardianPhone: dto.guardianPhone?.trim() || null,
          address: dto.address?.trim() || null,
          notes: dto.notes?.trim() || null,
        },
        select: { id: true },
      });
      return this.get(tenantId, student.id);
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('A student record or student number already exists in this workspace');
      throw error;
    }
  }

  async update(tenantId: string, id: string, dto: UpdateStudentDto) {
    await this.get(tenantId, id);
    try {
      await this.prisma.studentProfile.updateMany({
        where: { tenantId, id },
        data: {
          studentNumber: dto.studentNumber?.trim().toUpperCase(),
          dateOfBirth: dto.dateOfBirth === undefined ? undefined : dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          gender: dto.gender === undefined ? undefined : dto.gender?.trim() || null,
          guardianName: dto.guardianName === undefined ? undefined : dto.guardianName?.trim() || null,
          guardianPhone: dto.guardianPhone === undefined ? undefined : dto.guardianPhone?.trim() || null,
          address: dto.address === undefined ? undefined : dto.address?.trim() || null,
          notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
          status: dto.status,
        },
      });
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('Student number already exists in this workspace');
      throw error;
    }
    return this.get(tenantId, id);
  }

  async archive(tenantId: string, id: string) {
    await this.get(tenantId, id);
    return this.prisma.studentProfile.updateMany({
      where: { tenantId, id, status: AcademicEntityStatus.ACTIVE },
      data: { status: AcademicEntityStatus.ARCHIVED },
    });
  }

  async enroll(tenantId: string, studentId: string, dto: CreateStudentEnrollmentDto) {
    const student = await this.prisma.studentProfile.findFirst({
      where: { tenantId, id: studentId, status: AcademicEntityStatus.ACTIVE },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Active student record not found');
    const academicClass = await this.prisma.academicClass.findFirst({
      where: { tenantId, id: dto.classId, status: AcademicEntityStatus.ACTIVE },
      select: { id: true, academicYear: true },
    });
    if (!academicClass) throw new NotFoundException('Active class not found in this workspace');
    if (academicClass.academicYear && academicClass.academicYear !== dto.academicYear) {
      throw new BadRequestException('Academic year does not match the selected class');
    }
    try {
      const enrollment = await this.prisma.studentClassEnrollment.create({
        data: { tenantId, studentProfileId: studentId, classId: dto.classId, academicYear: dto.academicYear },
        include: { academicClass: { select: { id: true, code: true, name: true, academicYear: true } } },
      });
      return enrollment;
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('Student is already enrolled in this class for the selected academic year');
      throw error;
    }
  }

  async updateEnrollment(tenantId: string, studentId: string, enrollmentId: string, dto: UpdateStudentEnrollmentDto) {
    const result = await this.prisma.studentClassEnrollment.updateMany({
      where: { tenantId, studentProfileId: studentId, id: enrollmentId },
      data: {
        status: dto.status,
        completedAt: dto.status === StudentEnrollmentStatus.COMPLETED ? new Date() : null,
      },
    });
    if (!result.count) throw new NotFoundException('Student class enrollment not found');
    return this.prisma.studentClassEnrollment.findFirst({
      where: { tenantId, studentProfileId: studentId, id: enrollmentId },
      include: { academicClass: { select: { id: true, code: true, name: true, academicYear: true } } },
    });
  }

  async classRoster(tenantId: string, classId: string, academicYear?: number) {
    const academicClass = await this.prisma.academicClass.findFirst({
      where: { tenantId, id: classId, status: AcademicEntityStatus.ACTIVE },
      select: { id: true, code: true, name: true, academicYear: true },
    });
    if (!academicClass) throw new NotFoundException('Class not found');
    const enrollments = await this.prisma.studentClassEnrollment.findMany({
      where: {
        tenantId, classId, status: StudentEnrollmentStatus.ACTIVE,
        ...(academicYear ? { academicYear } : {}),
        studentProfile: { status: AcademicEntityStatus.ACTIVE },
      },
      include: {
        studentProfile: { include: studentInclude },
      },
      orderBy: { studentProfile: { studentNumber: 'asc' } },
    });
    return { academicClass, items: enrollments, total: enrollments.length };
  }

  private isUnique(error: unknown) {
    return typeof error === 'object' && error !== null && 'code' in error
      && (error as { code?: string }).code === 'P2002';
  }
}
