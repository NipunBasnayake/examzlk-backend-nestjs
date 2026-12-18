import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StudentService } from './student.service';

describe('StudentService tenant isolation', () => {
  const prisma = {
    studentProfile: {
      findMany: jest.fn(), count: jest.fn(), findFirst: jest.fn(),
      create: jest.fn(), updateMany: jest.fn(),
    },
    tenantMembership: { findFirst: jest.fn(), findMany: jest.fn() },
    academicClass: { findFirst: jest.fn() },
    studentClassEnrollment: { create: jest.fn(), updateMany: jest.fn(), findFirst: jest.fn(), findMany: jest.fn() },
  };
  const service = new StudentService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('scopes the directory to the active tenant and applies bounded pagination', async () => {
    prisma.studentProfile.findMany.mockResolvedValue([]);
    prisma.studentProfile.count.mockResolvedValue(0);

    const result = await service.list('tenant-a', { q: 'STU', page: 2, limit: 500 });

    expect(prisma.studentProfile.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant-a', status: 'ACTIVE' }),
      skip: 100,
      take: 100,
    }));
    expect(result).toMatchObject({ page: 2, limit: 100, total: 0 });
  });

  it('requires an active membership with the STUDENT role before creating a profile', async () => {
    prisma.tenantMembership.findFirst.mockResolvedValue(null);

    await expect(service.create('tenant-a', {
      membershipId: '00000000-0000-4000-8000-000000000001',
      studentNumber: 'STU-001',
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.studentProfile.create).not.toHaveBeenCalled();
  });

  it('rejects an academic year that conflicts with the selected class', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-a' });
    prisma.academicClass.findFirst.mockResolvedValue({ id: 'class-a', academicYear: 2026 });

    await expect(service.enroll('tenant-a', 'student-a', {
      classId: '00000000-0000-4000-8000-000000000002',
      academicYear: 2027,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.studentClassEnrollment.create).not.toHaveBeenCalled();
  });

  it('returns not found for a student outside the requested tenant', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue(null);

    await expect(service.get('tenant-b', 'student-a')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.studentProfile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-b', id: 'student-a' },
    }));
  });
  it('combines normalized text search with tenant-scoped class and year filters', async () => {
    prisma.studentProfile.findMany.mockResolvedValue([]);
    prisma.studentProfile.count.mockResolvedValue(0);

    await service.list('tenant-a', {
      q: '  Ada  ',
      classId: '00000000-0000-4000-8000-000000000002',
      academicYear: 2026,
      page: 1,
      limit: 10,
    });

    const args = prisma.studentProfile.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenantId: 'tenant-a',
      status: 'ACTIVE',
      enrollments: { some: { classId: '00000000-0000-4000-8000-000000000002', academicYear: 2026, status: 'ACTIVE' } },
    });
    expect(args.where.OR).toEqual(expect.arrayContaining([
      { studentNumber: { contains: 'Ada', mode: 'insensitive' } },
      { membership: { is: { user: { is: { email: { contains: 'Ada', mode: 'insensitive' } } } } } },
    ]));
  });

  it('normalizes student numbers and trims optional profile fields on creation', async () => {
    prisma.tenantMembership.findFirst.mockResolvedValue({ id: 'membership-a' });
    prisma.studentProfile.create.mockResolvedValue({ id: 'student-a' });
    prisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-a', studentNumber: 'STU-001' });

    await service.create('tenant-a', {
      membershipId: '00000000-0000-4000-8000-000000000001',
      studentNumber: ' stu-001 ',
      guardianName: '  Parent Name  ',
    });

    expect(prisma.studentProfile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tenantId: 'tenant-a',
        membershipId: 'membership-a',
        studentNumber: 'STU-001',
        guardianName: 'Parent Name',
      }),
    }));
  });

  it('maps duplicate student profile constraints to a conflict response', async () => {
    prisma.tenantMembership.findFirst.mockResolvedValue({ id: 'membership-a' });
    prisma.studentProfile.create.mockRejectedValue({ code: 'P2002' });

    await expect(service.create('tenant-a', {
      membershipId: '00000000-0000-4000-8000-000000000001',
      studentNumber: 'STU-001',
    })).rejects.toMatchObject({ status: 409 });
  });

  it('updates a student only inside the active tenant scope', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-a' });
    prisma.studentProfile.updateMany.mockResolvedValue({ count: 1 });

    await service.update('tenant-a', 'student-a', { guardianName: 'Updated Guardian' });

    expect(prisma.studentProfile.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-a', id: 'student-a' },
      data: expect.objectContaining({ guardianName: 'Updated Guardian' }),
    }));
  });

  it('archives only an active student in the selected tenant', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-a' });
    prisma.studentProfile.updateMany.mockResolvedValue({ count: 1 });

    await service.archive('tenant-a', 'student-a');

    expect(prisma.studentProfile.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-a', id: 'student-a', status: 'ACTIVE' },
      data: { status: 'ARCHIVED' },
    });
  });

  it('does not enroll a student from another tenant', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue(null);

    await expect(service.enroll('tenant-a', 'student-outside-tenant', {
      classId: '00000000-0000-4000-8000-000000000002',
      academicYear: 2026,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.academicClass.findFirst).not.toHaveBeenCalled();
    expect(prisma.studentClassEnrollment.create).not.toHaveBeenCalled();
  });

  it('maps duplicate class enrolments to a conflict response', async () => {
    prisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-a' });
    prisma.academicClass.findFirst.mockResolvedValue({ id: 'class-a', academicYear: 2026 });
    prisma.studentClassEnrollment.create.mockRejectedValue({ code: 'P2002' });

    await expect(service.enroll('tenant-a', 'student-a', {
      classId: '00000000-0000-4000-8000-000000000002',
      academicYear: 2026,
    })).rejects.toMatchObject({ status: 409 });
  });

  it('prevents updating an enrolment outside the student and tenant scope', async () => {
    prisma.studentClassEnrollment.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.updateEnrollment('tenant-a', 'student-a', 'enrolment-other', {
      status: 'COMPLETED',
    })).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.studentClassEnrollment.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-a', studentProfileId: 'student-a', id: 'enrolment-other' },
    }));
    expect(prisma.studentClassEnrollment.findFirst).not.toHaveBeenCalled();
  });

  it('returns only active roster enrolments from the selected tenant and year', async () => {
    prisma.academicClass.findFirst.mockResolvedValue({ id: 'class-a', code: 'C1', name: 'Class 1', academicYear: 2026 });
    prisma.studentClassEnrollment.findMany.mockResolvedValue([]);

    const result = await service.classRoster('tenant-a', 'class-a', 2026);

    expect(prisma.academicClass.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: 'tenant-a', id: 'class-a', status: 'ACTIVE' },
    }));
    expect(prisma.studentClassEnrollment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-a',
        classId: 'class-a',
        academicYear: 2026,
        status: 'ACTIVE',
        studentProfile: { status: 'ACTIVE' },
      }),
    }));
    expect(result.total).toBe(0);
  });

  it('lists only eligible STUDENT memberships in the requested tenant', async () => {
    prisma.tenantMembership.findMany.mockResolvedValue([]);

    await service.eligibleMemberships('tenant-a', { q: '  learner  ', limit: 10 });

    expect(prisma.tenantMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tenantId: 'tenant-a',
        status: 'ACTIVE',
        tenant: { status: 'ACTIVE' },
        assignments: { some: { status: 'ACTIVE', role: { code: 'STUDENT', status: 'ACTIVE' } } },
        studentProfile: null,
        user: { is: { OR: expect.arrayContaining([
          { email: { contains: 'learner', mode: 'insensitive' } },
          { profile: { is: { displayName: { contains: 'learner', mode: 'insensitive' } } } },
        ]) } },
      }),
      take: 10,
    }));
  });

  it('caps eligible membership lookups to fifty records', async () => {
    prisma.tenantMembership.findMany.mockResolvedValue([]);

    await service.eligibleMemberships('tenant-a', { limit: 500 });

    expect(prisma.tenantMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 50 }));
  });

});
