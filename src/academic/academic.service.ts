import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CreateClassDto, CreateSubjectDto, UpdateClassDto, UpdateSubjectDto } from './academic.dto';

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService) {}

  listSubjects(tenantId: string, query = '') {
    return this.prisma.subject.findMany({
      where: { tenantId, status: 'ACTIVE', ...(query ? { OR: [{ name: { contains: query, mode: 'insensitive' } }, { code: { contains: query, mode: 'insensitive' } }] } : {}) },
      orderBy: [{ name: 'asc' }, { code: 'asc' }],
    });
  }
  async createSubject(tenantId: string, dto: CreateSubjectDto) {
    try {
      return await this.prisma.subject.create({ data: { tenantId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), description: dto.description?.trim() || null } });
    } catch (error) { if (this.isUniqueConflict(error)) throw new ConflictException('A subject with this code already exists in this workspace'); throw error; }
  }
  async updateSubject(tenantId: string, id: string, dto: UpdateSubjectDto) {
    await this.requireSubject(tenantId, id);
    return this.prisma.subject.update({ where: { id }, data: { name: dto.name?.trim(), description: dto.description === undefined ? undefined : dto.description.trim() || null } });
  }
  async archiveSubject(tenantId: string, id: string) {
    await this.requireSubject(tenantId, id);
    return this.prisma.subject.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }
  listClasses(tenantId: string, query = '') {
    return this.prisma.academicClass.findMany({
      where: { tenantId, status: 'ACTIVE', ...(query ? { OR: [{ name: { contains: query, mode: 'insensitive' } }, { code: { contains: query, mode: 'insensitive' } }] } : {}) },
      include: { subjects: { include: { subject: { select: { id: true, code: true, name: true } } } } },
      orderBy: [{ academicYear: 'desc' }, { name: 'asc' }],
    });
  }
  async createClass(tenantId: string, dto: CreateClassDto) {
    const subjectIds = [...new Set(dto.subjectIds ?? [])];
    await this.assertSubjectsBelongToTenant(tenantId, subjectIds);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const academicClass = await tx.academicClass.create({ data: { tenantId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), gradeLevel: dto.gradeLevel, academicYear: dto.academicYear, description: dto.description?.trim() || null } });
        if (subjectIds.length) await tx.classSubject.createMany({ data: subjectIds.map((subjectId) => ({ tenantId, classId: academicClass.id, subjectId })) });
        return tx.academicClass.findUniqueOrThrow({ where: { id: academicClass.id }, include: { subjects: { include: { subject: { select: { id: true, code: true, name: true } } } } } });
      });
    } catch (error) { if (this.isUniqueConflict(error)) throw new ConflictException('A class with this code already exists in this workspace'); throw error; }
  }
  async updateClass(tenantId: string, id: string, dto: UpdateClassDto) {
    await this.requireClass(tenantId, id);
    if (dto.subjectIds) await this.assertSubjectsBelongToTenant(tenantId, dto.subjectIds);
    return this.prisma.$transaction(async (tx) => {
      await tx.academicClass.update({ where: { id }, data: { name: dto.name?.trim(), gradeLevel: dto.gradeLevel, academicYear: dto.academicYear, description: dto.description === undefined ? undefined : dto.description.trim() || null } });
      if (dto.subjectIds) {
        await tx.classSubject.deleteMany({ where: { tenantId, classId: id } });
        const subjectIds = [...new Set(dto.subjectIds)];
        if (subjectIds.length) await tx.classSubject.createMany({ data: subjectIds.map((subjectId) => ({ tenantId, classId: id, subjectId })) });
      }
      return tx.academicClass.findUniqueOrThrow({ where: { id }, include: { subjects: { include: { subject: { select: { id: true, code: true, name: true } } } } } });
    });
  }
  async archiveClass(tenantId: string, id: string) {
    await this.requireClass(tenantId, id);
    return this.prisma.academicClass.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }
  private async requireSubject(tenantId: string, id: string) {
    const record = await this.prisma.subject.findFirst({ where: { id, tenantId, status: 'ACTIVE' } });
    if (!record) throw new NotFoundException('Subject not found');
    return record;
  }
  private async requireClass(tenantId: string, id: string) {
    const record = await this.prisma.academicClass.findFirst({ where: { id, tenantId, status: 'ACTIVE' } });
    if (!record) throw new NotFoundException('Class not found');
    return record;
  }
  private async assertSubjectsBelongToTenant(tenantId: string, ids: string[]) {
    if (!ids.length) return;
    const count = await this.prisma.subject.count({ where: { tenantId, id: { in: ids }, status: 'ACTIVE' } });
    if (count !== ids.length) throw new NotFoundException('One or more subjects are unavailable in this workspace');
  }
  private isUniqueConflict(error: unknown): boolean { return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002'; }
}
