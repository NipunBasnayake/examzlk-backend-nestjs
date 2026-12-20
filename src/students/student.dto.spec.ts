import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStudentDto, CreateStudentEnrollmentDto, StudentListQueryDto } from './student.dto';

describe('Student DTO validation', () => {
  it('accepts a valid student profile payload', async () => {
    const dto = plainToInstance(CreateStudentDto, {
      membershipId: '00000000-0000-4000-8000-000000000001',
      studentNumber: 'STU-001',
      guardianName: 'Guardian',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects a malformed membership UUID', async () => {
    const dto = plainToInstance(CreateStudentDto, { membershipId: 'not-a-uuid', studentNumber: 'STU-001' });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toContain('membershipId');
  });

  it('transforms and bounds directory pagination values', async () => {
    const dto = plainToInstance(StudentListQueryDto, { page: '2', limit: '101', academicYear: '2026' });
    expect(dto.page).toBe(2);
    expect(dto.academicYear).toBe(2026);
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toContain('limit');
  });

  it('rejects academic years outside the supported range', async () => {
    const dto = plainToInstance(CreateStudentEnrollmentDto, {
      classId: '00000000-0000-4000-8000-000000000002',
      academicYear: 1999,
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toContain('academicYear');
  });
});
