import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { AcademicService } from './academic.service';
import { CreateClassDto, CreateSubjectDto, UpdateClassDto, UpdateSubjectDto } from './academic.dto';

class IdParamDto { @IsUUID('4') id!: string; }
@Controller()
@UseGuards(AccessTokenGuard, WorkspaceGuard)
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}
  @Get('subjects') subjects(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listSubjects(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @Post('subjects') createSubject(@Req() req: WorkspaceRequest, @Body() dto: CreateSubjectDto) { return this.academic.createSubject(req.workspace!.tenantId, dto); }
  @Patch('subjects/:id') updateSubject(@Req() req: WorkspaceRequest, @Param('id') id: string, @Body() dto: UpdateSubjectDto) { return this.academic.updateSubject(req.workspace!.tenantId, id, dto); }
  @Delete('subjects/:id') archiveSubject(@Req() req: WorkspaceRequest, @Param('id') id: string) { return this.academic.archiveSubject(req.workspace!.tenantId, id); }
  @Get('classes') classes(@Req() req: WorkspaceRequest, @Query('q') q?: string) { return this.academic.listClasses(req.workspace!.tenantId, q?.trim().slice(0, 100)); }
  @Post('classes') createClass(@Req() req: WorkspaceRequest, @Body() dto: CreateClassDto) { return this.academic.createClass(req.workspace!.tenantId, dto); }
  @Patch('classes/:id') updateClass(@Req() req: WorkspaceRequest, @Param('id') id: string, @Body() dto: UpdateClassDto) { return this.academic.updateClass(req.workspace!.tenantId, id, dto); }
  @Delete('classes/:id') archiveClass(@Req() req: WorkspaceRequest, @Param('id') id: string) { return this.academic.archiveClass(req.workspace!.tenantId, id); }
}
