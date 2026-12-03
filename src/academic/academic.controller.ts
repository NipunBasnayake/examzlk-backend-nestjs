import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { AcademicService } from './academic.service';
import { AcademicPermissionGuard, RequireAcademicPermission } from './academic-permission.guard';
import { CreateClassDto, CreateSubjectDto, UpdateClassDto, UpdateSubjectDto } from './academic.dto';

@Controller()
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}
  @RequireAcademicPermission('subject.read')
  @Get('subjects') @RequireWorkspacePermissions('subject.read') subjects(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listSubjects(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @RequireAcademicPermission('subject.manage')
  @Post('subjects') @RequireWorkspacePermissions('subject.manage') createSubject(@Req() req: WorkspaceRequest, @Body() dto: CreateSubjectDto) { return this.academic.createSubject(req.workspace!.tenantId, dto); }
  @RequireAcademicPermission('subject.manage')
  @Patch('subjects/:id') @RequireWorkspacePermissions('subject.manage') updateSubject(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateSubjectDto) { return this.academic.updateSubject(req.workspace!.tenantId, id, dto); }
  @RequireAcademicPermission('subject.manage')
  @Delete('subjects/:id') @RequireWorkspacePermissions('subject.manage') archiveSubject(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.academic.archiveSubject(req.workspace!.tenantId, id); }
  @RequireAcademicPermission('class.read')
  @Get('classes') @RequireWorkspacePermissions('class.read') classes(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listClasses(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @RequireAcademicPermission('class.manage')
  @Post('classes') @RequireWorkspacePermissions('class.manage') createClass(@Req() req: WorkspaceRequest, @Body() dto: CreateClassDto) { return this.academic.createClass(req.workspace!.tenantId, dto); }
  @RequireAcademicPermission('class.manage')
  @Patch('classes/:id') @RequireWorkspacePermissions('class.manage') updateClass(@Req() req: WorkspaceRequest, @Param('id') id: string, @Body() dto: UpdateClassDto) { return this.academic.updateClass(req.workspace!.tenantId, id, dto); }
  @RequireAcademicPermission('class.manage')
  @Delete('classes/:id') @RequireWorkspacePermissions('class.manage') archiveClass(@Req() req: WorkspaceRequest, @Param('id') id: string) { return this.academic.archiveClass(req.workspace!.tenantId, id); }
}
