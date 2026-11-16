import { Body, Controller, Get, Headers, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AccessTokenGuard } from '../auth/auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { TenantService } from './tenant.service';
import { WorkspaceGuard, type WorkspaceRequest } from './tenant.guard';
class CreateTenantDto { @IsString() @MinLength(2) name!: string; @IsString() @Matches(/^[a-z0-9-]+$/) slug!: string; }
class UpdateTenantDto { @IsOptional() @IsString() @MinLength(2) name?: string; }
@Controller('tenants')
@UseGuards(AccessTokenGuard)
export class TenantController {
  constructor(private readonly tenants: TenantService) {}
  @Post() create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTenantDto) { return this.tenants.create(req.user!.sub, dto); }
  @Get() list(@Req() req: AuthenticatedRequest) { return this.tenants.list(req.user!.sub); }
  @Get('context') context(@Req() req: AuthenticatedRequest, @Headers('x-workspace-id') tenantId: string) { return this.tenants.context(req.user!.sub, tenantId); }
  @UseGuards(WorkspaceGuard)
  @Patch('current') update(@Req() req: WorkspaceRequest, @Body() dto: UpdateTenantDto) { return this.tenants.update(req.user!.sub, req.workspace!.tenantId, dto); }
  @UseGuards(WorkspaceGuard)
  @Post('current/suspend') suspend(@Req() req: WorkspaceRequest) { return this.tenants.setStatus(req.user!.sub, req.workspace!.tenantId, 'SUSPENDED'); }
  @UseGuards(WorkspaceGuard)
  @Post('current/close') close(@Req() req: WorkspaceRequest) { return this.tenants.setStatus(req.user!.sub, req.workspace!.tenantId, 'CLOSED'); }
}
