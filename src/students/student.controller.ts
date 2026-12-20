import {
  Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import {
  CreateStudentDto, CreateStudentEnrollmentDto, EligibleStudentMembershipQueryDto, StudentListQueryDto,
  UpdateStudentDto, UpdateStudentEnrollmentDto,
} from './student.dto';
import { StudentService } from './student.service';

@Controller('students')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class StudentController {
  constructor(private readonly students: StudentService, private readonly audit: AuditService) {}

  private record(req: WorkspaceRequest, action: string, resourceType: string, resourceId?: string) {
    return this.audit.recordAudit({
      actorUserId: req.workspace!.userId,
      tenantId: req.workspace!.tenantId,
      action, resourceType, resourceId,
      correlationId: req.requestId,
    });
  }

  @Get()
  @RequireWorkspacePermissions('student.read')
  list(@Req() req: WorkspaceRequest, @Query() query: StudentListQueryDto) {
    return this.students.list(req.workspace!.tenantId, query);
  }

  @Post()
  @RequireWorkspacePermissions('student.manage')
  async create(@Req() req: WorkspaceRequest, @Body() dto: CreateStudentDto) {
    const student = await this.students.create(req.workspace!.tenantId, dto);
    await this.record(req, 'student.create', 'StudentProfile', student.id);
    return student;
  }

  @Get('classes/:classId/roster')
  @RequireWorkspacePermissions('student.read')
  classRoster(
    @Req() req: WorkspaceRequest,
    @Param('classId', new ParseUUIDPipe({ version: '4' })) classId: string,
  ) {
    return this.students.classRoster(req.workspace!.tenantId, classId);
  }

  @Get('eligible-memberships')
  @RequireWorkspacePermissions('student.manage')
  eligibleMemberships(
    @Req() req: WorkspaceRequest,
    @Query() query: EligibleStudentMembershipQueryDto,
  ) {
    return this.students.eligibleMemberships(req.workspace!.tenantId, query);
  }

  @Get(':id')
  @RequireWorkspacePermissions('student.read')
  get(
    @Req() req: WorkspaceRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.students.get(req.workspace!.tenantId, id);
  }

  @Patch(':id')
  @RequireWorkspacePermissions('student.manage')
  async update(
    @Req() req: WorkspaceRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateStudentDto,
  ) {
    const student = await this.students.update(req.workspace!.tenantId, id, dto);
    await this.record(req, 'student.update', 'StudentProfile', id);
    return student;
  }

  @Delete(':id')
  @RequireWorkspacePermissions('student.manage')
  async archive(
    @Req() req: WorkspaceRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const result = await this.students.archive(req.workspace!.tenantId, id);
    await this.record(req, 'student.archive', 'StudentProfile', id);
    return result;
  }

  @Post(':id/enrollments')
  @RequireWorkspacePermissions('enrollment.manage')
  async enroll(
    @Req() req: WorkspaceRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateStudentEnrollmentDto,
  ) {
    const enrollment = await this.students.enroll(req.workspace!.tenantId, id, dto);
    await this.record(req, 'student.enroll', 'StudentClassEnrollment', enrollment.id);
    return enrollment;
  }

  @Patch(':id/enrollments/:enrollmentId')
  @RequireWorkspacePermissions('enrollment.manage')
  async updateEnrollment(
    @Req() req: WorkspaceRequest,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('enrollmentId', new ParseUUIDPipe({ version: '4' })) enrollmentId: string,
    @Body() dto: UpdateStudentEnrollmentDto,
  ) {
    const enrollment = await this.students.updateEnrollment(req.workspace!.tenantId, id, enrollmentId, dto);
    await this.record(req, 'student.enrollment.update', 'StudentClassEnrollment', enrollmentId);
    return enrollment;
  }
}
