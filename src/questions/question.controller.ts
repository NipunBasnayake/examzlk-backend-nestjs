import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { CreateQuestionAssetDto, CreateQuestionDto, ImportQuestionsDto, QuestionListQueryDto, ReviewQuestionDto, UpdateQuestionDto } from './question.dto';
import { QuestionService } from './question.service';

@Controller('questions')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class QuestionController {
  constructor(private readonly questions: QuestionService) {}

  @Get('export')
  @RequireWorkspacePermissions('question.export')
  export(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) {
    return this.questions.exportQuestions(req.workspace!.tenantId, query);
  }

  @Post('import')
  @RequireWorkspacePermissions('question.import')
  import(@Req() req: WorkspaceRequest, @Body() dto: ImportQuestionsDto) {
    return this.questions.importMany(req.workspace!.tenantId, req.workspace!.userId, dto.questions);
  }

  @Get('review-queue')
  @RequireWorkspacePermissions('question.review')
  reviewQueue(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) {
    return this.questions.list(req.workspace!.tenantId, { ...query, status: 'PENDING_REVIEW' });
  }

  @Get()
  @RequireWorkspacePermissions('question.read')
  list(@Req() req: WorkspaceRequest, @Query() query: QuestionListQueryDto) {
    return this.questions.list(req.workspace!.tenantId, query);
  }

  @Post()
  @RequireWorkspacePermissions('question.create')
  create(@Req() req: WorkspaceRequest, @Body() dto: CreateQuestionDto) {
    return this.questions.create(req.workspace!.tenantId, req.workspace!.userId, dto);
  }

  @Get(':id/answer')
  @RequireWorkspacePermissions('question.answer.read')
  answer(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.getAnswer(req.workspace!.tenantId, id);
  }

  @Get(':id/versions')
  @RequireWorkspacePermissions('question.review', 'question.answer.read')
  versions(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.versions(req.workspace!.tenantId, id);
  }

  @Get(':id/reviews')
  @RequireWorkspacePermissions('question.review')
  reviews(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.reviews(req.workspace!.tenantId, id);
  }

  @Get(':id')
  @RequireWorkspacePermissions('question.read')
  get(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.get(req.workspace!.tenantId, id);
  }

  @Patch(':id')
  @RequireWorkspacePermissions('question.update')
  update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateQuestionDto) {
    return this.questions.update(req.workspace!.tenantId, req.workspace!.userId, id, dto);
  }

  @Post(':id/duplicate')
  @RequireWorkspacePermissions('question.create')
  duplicate(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.duplicate(req.workspace!.tenantId, req.workspace!.userId, id);
  }

  @Post(':id/submit-review')
  @RequireWorkspacePermissions('question.update')
  submitForReview(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.submitForReview(req.workspace!.tenantId, id);
  }

  @Post(':id/review')
  @RequireWorkspacePermissions('question.review')
  review(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: ReviewQuestionDto) {
    return this.questions.review(req.workspace!.tenantId, req.workspace!.userId, id, dto);
  }

  @Post(':id/assets')
  @RequireWorkspacePermissions('question.update')
  addAsset(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: CreateQuestionAssetDto) {
    return this.questions.addAsset(req.workspace!.tenantId, id, dto);
  }

  @Delete(':id')
  @RequireWorkspacePermissions('question.archive')
  archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.questions.archive(req.workspace!.tenantId, id);
  }
}
