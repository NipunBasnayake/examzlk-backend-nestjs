import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { AcademicService } from './academic.service';
import { CreateClassDto, CreateSubjectDto, UpdateClassDto, UpdateSubjectDto } from './academic.dto';

@Controller()
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class AcademicController {
  constructor(private readonly academic: AcademicService, private readonly audit: AuditService) {}
  private record(req: WorkspaceRequest, action: string, type: string, id?: string) {
    return this.audit.recordAudit({ actorUserId: req.workspace!.userId, tenantId: req.workspace!.tenantId, action, resourceType: type, resourceId: id, correlationId: req.requestId });
  }
  @Get('subjects') @RequireWorkspacePermissions('subject.read') subjects(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listSubjects(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @Post('subjects') @RequireWorkspacePermissions('subject.manage') async createSubject(@Req() req: WorkspaceRequest, @Body() dto: CreateSubjectDto) { const result = await this.academic.createSubject(req.workspace!.tenantId, dto); await this.record(req, 'subject.create', 'Subject', result.id); return result; }
  @Patch('subjects/:id') @RequireWorkspacePermissions('subject.manage') async updateSubject(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateSubjectDto) { const result = await this.academic.updateSubject(req.workspace!.tenantId, id, dto); await this.record(req, 'subject.update', 'Subject', id); return result; }
  @Delete('subjects/:id') @RequireWorkspacePermissions('subject.manage') async archiveSubject(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { const result = await this.academic.archiveSubject(req.workspace!.tenantId, id); await this.record(req, 'subject.archive', 'Subject', id); return result; }
  @Get('classes') @RequireWorkspacePermissions('class.read') classes(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listClasses(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @Post('classes') @RequireWorkspacePermissions('class.manage') async createClass(@Req() req: WorkspaceRequest, @Body() dto: CreateClassDto) { const result = await this.academic.createClass(req.workspace!.tenantId, dto); await this.record(req, 'class.create', 'AcademicClass', result.id); return result; }
  @Patch('classes/:id') @RequireWorkspacePermissions('class.manage') async updateClass(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateClassDto) { const result = await this.academic.updateClass(req.workspace!.tenantId, id, dto); await this.record(req, 'class.update', 'AcademicClass', id); return result; }
  @Delete('classes/:id') @RequireWorkspacePermissions('class.manage') async archiveClass(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { const result = await this.academic.archiveClass(req.workspace!.tenantId, id); await this.record(req, 'class.archive', 'AcademicClass', id); return result; }
}
