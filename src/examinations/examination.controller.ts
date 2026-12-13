import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ExaminationStatus } from '@prisma/client';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { ConfigureExaminationDto, CreateExaminationDto, CreateSessionDto, UpdateExaminationDto, UpdateSessionDto } from './examination.dto';
import { ExaminationService } from './examination.service';

@Controller('examinations')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class ExaminationController {
  constructor(private readonly examinations: ExaminationService, private readonly audit: AuditService) {}
  private record(req: WorkspaceRequest, action: string, type: string, id?: string) {
    return this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType: type, resourceId: id, correlationId: req.requestId });
  }
  @Get() @RequireWorkspacePermissions('examination.read') list(@Req() req: WorkspaceRequest, @Query('q') q?: string, @Query('status') status?: ExaminationStatus, @Query('year') year?: string) {
    const parsedYear = year && /^20\d{2}$/.test(year) ? Number(year) : undefined;
    const validStatus = status && Object.values(ExaminationStatus).includes(status) ? status : undefined;
    return this.examinations.list(req.workspace!.tenantId, { q: q?.trim().slice(0, 100), status: validStatus, year: parsedYear });
  }
  @Get(':id') @RequireWorkspacePermissions('examination.read') get(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.examinations.get(req.workspace!.tenantId, id); }
  @Post() @RequireWorkspacePermissions('examination.manage') async create(@Req() req: WorkspaceRequest, @Body() dto: CreateExaminationDto) { const result = await this.examinations.create(req.workspace!.tenantId, dto); await this.record(req, 'examination.create', 'Examination', result.id); return result; }
  @Patch(':id') @RequireWorkspacePermissions('examination.manage') async update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateExaminationDto) { const result = await this.examinations.update(req.workspace!.tenantId, id, dto); await this.record(req, 'examination.update', 'Examination', id); return result; }
  @Put(':id/configure') @RequireWorkspacePermissions('examination.manage') async configure(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: ConfigureExaminationDto) { const result = await this.examinations.configure(req.workspace!.tenantId, id, dto); await this.record(req, 'examination.configure', 'Examination', id); return result; }
  @Delete(':id') @RequireWorkspacePermissions('examination.manage') async archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { const result = await this.examinations.archive(req.workspace!.tenantId, id); await this.record(req, 'examination.archive', 'Examination', id); return result; }
  @Post(':id/sessions') @RequireWorkspacePermissions('examination.manage') async createSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: CreateSessionDto) { const result = await this.examinations.createSession(req.workspace!.tenantId, id, dto); await this.record(req, 'examination.session.create', 'ExaminationSession', result.id); return result; }
  @Patch(':id/sessions/:sessionId') @RequireWorkspacePermissions('examination.manage') async updateSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string, @Body() dto: UpdateSessionDto) { const result = await this.examinations.updateSession(req.workspace!.tenantId, id, sessionId, dto); await this.record(req, 'examination.session.update', 'ExaminationSession', sessionId); return result; }
  @Delete(':id/sessions/:sessionId') @RequireWorkspacePermissions('examination.manage') async cancelSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string) { const result = await this.examinations.cancelSession(req.workspace!.tenantId, id, sessionId); await this.record(req, 'examination.session.cancel', 'ExaminationSession', sessionId); return result; }
}
