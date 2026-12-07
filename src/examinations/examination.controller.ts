import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ExaminationStatus } from '@prisma/client';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { ConfigureExaminationDto, CreateExaminationDto, CreateSessionDto, UpdateExaminationDto, UpdateSessionDto } from './examination.dto';
import { ExaminationService } from './examination.service';

@Controller('examinations')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class ExaminationController {
  constructor(private readonly examinations: ExaminationService) {}
  @Get() @RequireWorkspacePermissions('examination.read') list(@Req() req: WorkspaceRequest, @Query('q') q?: string, @Query('status') status?: ExaminationStatus, @Query('year') year?: string) {
    const parsedYear = year && /^20\\d{2}$/.test(year) ? Number(year) : undefined;
    const validStatus = status && Object.values(ExaminationStatus).includes(status) ? status : undefined;
    return this.examinations.list(req.workspace!.tenantId, { q: q?.trim().slice(0, 100), status: validStatus, year: parsedYear });
  }
  @Get(':id') @RequireWorkspacePermissions('examination.read') get(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.examinations.get(req.workspace!.tenantId, id); }
  @Post() @RequireWorkspacePermissions('examination.manage') create(@Req() req: WorkspaceRequest, @Body() dto: CreateExaminationDto) { return this.examinations.create(req.workspace!.tenantId, dto); }
  @Patch(':id') @RequireWorkspacePermissions('examination.manage') update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateExaminationDto) { return this.examinations.update(req.workspace!.tenantId, id, dto); }
  @Put(':id/configure') @RequireWorkspacePermissions('examination.manage') configure(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: ConfigureExaminationDto) { return this.examinations.configure(req.workspace!.tenantId, id, dto); }
  @Delete(':id') @RequireWorkspacePermissions('examination.manage') archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.examinations.archive(req.workspace!.tenantId, id); }
  @Post(':id/sessions') @RequireWorkspacePermissions('examination.manage') createSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: CreateSessionDto) { return this.examinations.createSession(req.workspace!.tenantId, id, dto); }
  @Patch(':id/sessions/:sessionId') @RequireWorkspacePermissions('examination.manage') updateSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string, @Body() dto: UpdateSessionDto) { return this.examinations.updateSession(req.workspace!.tenantId, id, sessionId, dto); }
  @Delete(':id/sessions/:sessionId') @RequireWorkspacePermissions('examination.manage') cancelSession(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string) { return this.examinations.cancelSession(req.workspace!.tenantId, id, sessionId); }
}
