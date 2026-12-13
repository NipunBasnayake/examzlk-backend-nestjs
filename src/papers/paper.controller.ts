import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { AddPaperQuestionsDto, CreatePaperDto, PaperListQueryDto, ReorderPaperQuestionsDto, UpdatePaperDto, UpdatePaperQuestionDto } from './paper.dto';
import { PaperService } from './paper.service';

@Controller('papers')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class PaperController {
  constructor(private readonly papers: PaperService, private readonly audit: AuditService) {}
  private record(req: WorkspaceRequest, action: string, id?: string, metadata?: Record<string, string | number | boolean>) {
    return this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType: 'Paper', resourceId: id, correlationId: req.requestId, metadata });
  }

  @Get()
  @RequireWorkspacePermissions('paper.read')
  list(@Req() req: WorkspaceRequest, @Query() query: PaperListQueryDto) {
    return this.papers.list(req.workspace!.tenantId, query);
  }

  @Post()
  @RequireWorkspacePermissions('paper.create')
  async create(@Req() req: WorkspaceRequest, @Body() dto: CreatePaperDto) {
    const result = await this.papers.create(req.workspace!.tenantId, req.workspace!.userId, dto);
    await this.record(req, 'paper.create', result.id);
    return result;
  }

  @Get(':id')
  @RequireWorkspacePermissions('paper.read')
  get(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.papers.get(req.workspace!.tenantId, id);
  }

  @Patch(':id')
  @RequireWorkspacePermissions('paper.update')
  async update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdatePaperDto) {
    const result = await this.papers.update(req.workspace!.tenantId, id, dto);
    await this.record(req, 'paper.update', id);
    return result;
  }

  @Post(':id/questions')
  @RequireWorkspacePermissions('paper.update')
  async addQuestions(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: AddPaperQuestionsDto) {
    const result = await this.papers.addQuestions(req.workspace!.tenantId, id, dto);
    await this.record(req, 'paper.questions.add', id, { count: dto.questions.length });
    return result;
  }

  @Patch(':id/questions/:itemId')
  @RequireWorkspacePermissions('paper.update')
  async updateQuestion(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string, @Body() dto: UpdatePaperQuestionDto) {
    const result = await this.papers.updateQuestion(req.workspace!.tenantId, id, itemId, dto);
    await this.record(req, 'paper.question.update', id, { itemId, marks: dto.marks ?? 0 });
    return result;
  }

  @Put(':id/questions/order')
  @RequireWorkspacePermissions('paper.update')
  async reorder(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: ReorderPaperQuestionsDto) {
    const result = await this.papers.reorder(req.workspace!.tenantId, id, dto);
    await this.record(req, 'paper.questions.reorder', id, { count: dto.items.length });
    return result;
  }

  @Delete(':id/questions/:itemId')
  @RequireWorkspacePermissions('paper.update')
  async removeQuestion(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string) {
    const result = await this.papers.removeQuestion(req.workspace!.tenantId, id, itemId);
    await this.record(req, 'paper.question.remove', id, { itemId });
    return result;
  }

  @Post(':id/validate')
  @RequireWorkspacePermissions('paper.read')
  validate(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.papers.validate(req.workspace!.tenantId, id);
  }

  @Post(':id/publish')
  @RequireWorkspacePermissions('paper.publish')
  async publish(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.papers.publish(req.workspace!.tenantId, id);
    await this.record(req, 'paper.publish', id, { totalMarks: result.totalMarks, questionCount: result.questionCount });
    return result;
  }

  @Post(':id/duplicate')
  @RequireWorkspacePermissions('paper.create')
  async duplicate(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.papers.duplicate(req.workspace!.tenantId, req.workspace!.userId, id);
    await this.record(req, 'paper.duplicate', result.id, { sourcePaperId: id });
    return result;
  }

  @Delete(':id')
  @RequireWorkspacePermissions('paper.archive')
  async archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.papers.archive(req.workspace!.tenantId, id);
    await this.record(req, 'paper.archive', id);
    return result;
  }
}
