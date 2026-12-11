import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { CreateQuestionAssetDto, CreateQuestionDto, ImportQuestionsDto, QuestionListQueryDto, ReviewQuestionDto, UpdateQuestionDto } from './question.dto';
import { QuestionService } from './question.service';

@Controller('questions')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class QuestionController {
  constructor(private readonly questions: QuestionService, private readonly audit: AuditService) {}
  private async record(req: WorkspaceRequest, action: string, resourceType: string, resourceId?: string, metadata?: Record<string, string | number | boolean>) {
    await this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType, resourceId, correlationId: req.requestId, metadata });
  }

  @Get('export')
  @RequireWorkspacePermissions('question.export')
  async export(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) {
    const result = await this.questions.exportQuestions(req.workspace!.tenantId, query);
    await this.record(req, 'question.export', 'Question', undefined, { count: result.length });
    return result;
  }
  @Post('import')
  @RequireWorkspacePermissions('question.import')
  async import(@Req() req: WorkspaceRequest, @Body() dto: ImportQuestionsDto) {
    const result = await this.questions.importMany(req.workspace!.tenantId, req.workspace!.userId, dto.questions);
    await this.record(req, 'question.import', 'Question', undefined, { total: result.total, imported: result.imported, failed: result.failed });
    return result;
  }
  @Get('review-queue')
  @RequireWorkspacePermissions('question.review')
  reviewQueue(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) {
    return this.questions.list(req.workspace!.tenantId, { ...query, status: 'PENDING_REVIEW' });
  }
  @Get()
  @RequireWorkspacePermissions('question.read')
  list(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) { return this.questions.list(req.workspace!.tenantId, query); }
  @Post()
  @RequireWorkspacePermissions('question.create')
  async create(@Req() req: WorkspaceRequest, @Body() dto: CreateQuestionDto) {
    const result = await this.questions.create(req.workspace!.tenantId, req.workspace!.userId, dto);
    await this.record(req, 'question.create', 'Question', result.id, { code: result.code, type: result.type });
    return result;
  }
  @Get(':id/answer')
  @RequireWorkspacePermissions('question.answer.read')
  async answer(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.questions.getAnswer(req.workspace!.tenantId, id);
    await this.record(req, 'question.answer.read', 'Question', id);
    return result;
  }
  @Get(':id/versions')
  @RequireWorkspacePermissions('question.review', 'question.answer.read')
  async versions(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.questions.versions(req.workspace!.tenantId, id);
    await this.record(req, 'question.versions.read', 'Question', id, { count: result.length });
    return result;
  }
  @Get(':id/reviews')
  @RequireWorkspacePermissions('question.review')
  reviews(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.questions.reviews(req.workspace!.tenantId, id); }
  @Get(':id')
  @RequireWorkspacePermissions('question.read')
  get(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.questions.get(req.workspace!.tenantId, id); }
  @Patch(':id')
  @RequireWorkspacePermissions('question.update')
  async update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateQuestionDto) {
    const result = await this.questions.update(req.workspace!.tenantId, req.workspace!.userId, id, dto);
    await this.record(req, 'question.update', 'Question', id, { version: result.version });
    return result;
  }
  @Post(':id/duplicate')
  @RequireWorkspacePermissions('question.create')
  async duplicate(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.questions.duplicate(req.workspace!.tenantId, req.workspace!.userId, id);
    await this.record(req, 'question.duplicate', 'Question', result.id, { sourceQuestionId: id });
    return result;
  }
  @Post(':id/submit-review')
  @RequireWorkspacePermissions('question.update')
  async submitForReview(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.questions.submitForReview(req.workspace!.tenantId, id);
    await this.record(req, 'question.submit_review', 'Question', id);
    return result;
  }
  @Post(':id/review')
  @RequireWorkspacePermissions('question.review')
  async review(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: ReviewQuestionDto) {
    const result = await this.questions.review(req.workspace!.tenantId, req.workspace!.userId, id, dto);
    await this.record(req, 'question.review', 'Question', id, { decision: dto.decision });
    return result;
  }
  @Post(':id/assets')
  @RequireWorkspacePermissions('question.update')
  async addAsset(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: CreateQuestionAssetDto) {
    const result = await this.questions.addAsset(req.workspace!.tenantId, id, dto);
    await this.record(req, 'question.asset.add', 'Question', id, { mimeType: dto.mimeType, sizeBytes: dto.sizeBytes });
    return result;
  }
  @Delete(':id')
  @RequireWorkspacePermissions('question.archive')
  async archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.questions.archive(req.workspace!.tenantId, id);
    await this.record(req, 'question.archive', 'Question', id);
    return result;
  }
}
