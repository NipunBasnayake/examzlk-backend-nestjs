import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { SaveExamAnswerDto } from './student-exam.dto';
import { StudentExamService } from './student-exam.service';

@Controller('student-exams')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class StudentExamController {
  constructor(private readonly exams: StudentExamService, private readonly audit: AuditService) {}
  private record(req: WorkspaceRequest, action: string, id: string) {
    return this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType: 'ExamAttempt', resourceId: id, correlationId: req.requestId });
  }
  @Get()
  @RequireWorkspacePermissions('student.read')
  dashboard(@Req() req: WorkspaceRequest) { return this.exams.dashboard(req.workspace!.tenantId, req.workspace!.membershipId); }
  @Post('sessions/:sessionId/start')
  @RequireWorkspacePermissions('student.read')
  async start(@Req() req: WorkspaceRequest, @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string) {
    const result = await this.exams.start(req.workspace!.tenantId, req.workspace!.membershipId, sessionId);
    await this.record(req, 'exam_attempt.start', result.id);
    return result;
  }
  @Get('attempts/:attemptId')
  @RequireWorkspacePermissions('student.read')
  getAttempt(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.exams.getAttempt(req.workspace!.tenantId, req.workspace!.membershipId, id);
  }
  @Put('attempts/:attemptId/answers/:questionId')
  @RequireWorkspacePermissions('student.read')
  saveAnswer(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) attemptId: string, @Param('questionId', new ParseUUIDPipe({ version: '4' })) questionId: string, @Body() dto: SaveExamAnswerDto) {
    return this.exams.saveAnswer(req.workspace!.tenantId, req.workspace!.membershipId, attemptId, questionId, dto.answer);
  }
  @Post('attempts/:attemptId/submit')
  @RequireWorkspacePermissions('student.read')
  async submit(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.exams.submit(req.workspace!.tenantId, req.workspace!.membershipId, id);
    await this.record(req, 'exam_attempt.submit', id);
    return result;
  }
}