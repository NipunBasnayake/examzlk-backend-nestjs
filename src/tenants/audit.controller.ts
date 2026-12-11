import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from './workspace-permission.guard';
import { WorkspaceGuard, type WorkspaceRequest } from './tenant.guard';

@Controller('audit-logs')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}
  @Get()
  @RequireWorkspacePermissions('audit.read')
  list(
    @Req() req: WorkspaceRequest,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(25), ParseIntPipe) limit: number,
  ) {
    return this.audit.listTenant(req.workspace!.tenantId, page, limit);
  }
}
