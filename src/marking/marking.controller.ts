import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { SaveQuestionMarkDto } from './marking.dto';
import { MarkingService } from './marking.service';

@Controller()
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class MarkingController {
  constructor(private readonly marking: MarkingService, private readonly audit: AuditService) {}
  private record(req: WorkspaceRequest, action: string, id: string) {
    return this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType: 'ExamAttempt', resourceId: id, correlationId: req.requestId });
  }

  @Get('marking/queue')
  @RequireWorkspacePermissions('marking.manage')
  queue(@Req() req: WorkspaceRequest) { return this.marking.queue(req.workspace!.tenantId); }

  @Get('marking/attempts/:attemptId')
  @RequireWorkspacePermissions('marking.manage')
  getAttempt(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.marking.getAttempt(req.workspace!.tenantId, id);
  }

  @Post('marking/attempts/:attemptId/auto-grade')
  @RequireWorkspacePermissions('marking.manage')
  async autoGrade(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.marking.autoGrade(req.workspace!.tenantId, id, req.workspace!.userId);
    await this.record(req, 'exam_attempt.auto_grade', id);
    return result;
  }

  @Put('marking/attempts/:attemptId/questions/:questionId')
  @RequireWorkspacePermissions('marking.manage')
  async saveMark(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) attemptId: string, @Param('questionId', new ParseUUIDPipe({ version: '4' })) questionId: string, @Body() dto: SaveQuestionMarkDto) {
    const result = await this.marking.saveMark(req.workspace!.tenantId, attemptId, questionId, req.workspace!.userId, dto.awardedMarks, dto.feedback);
    await this.record(req, 'exam_attempt.question_mark', attemptId);
    return result;
  }

  @Post('marking/attempts/:attemptId/publish')
  @RequireWorkspacePermissions('results.publish')
  async publish(@Req() req: WorkspaceRequest, @Param('attemptId', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.marking.publish(req.workspace!.tenantId, id);
    await this.record(req, 'exam_result.publish', id);
    return result;
  }

  @Get('results')
  @RequireWorkspacePermissions('results.workspace.read')
  results(@Req() req: WorkspaceRequest) { return this.marking.results(req.workspace!.tenantId); }

  @Get('results/me')
  @RequireWorkspacePermissions('student.results.read')
  myResults(@Req() req: WorkspaceRequest) { return this.marking.myResults(req.workspace!.tenantId, req.workspace!.membershipId); }
}
