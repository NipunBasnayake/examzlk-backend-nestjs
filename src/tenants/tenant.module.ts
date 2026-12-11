import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TenantController } from './tenant.controller';
import { TenantService } from './tenant.service';
import { WorkspaceGuard } from './tenant.guard';
import { WorkspacePermissionGuard } from './workspace-permission.guard';
import { AuditController } from './audit.controller';
@Module({ imports: [JwtModule.register({})], controllers: [TenantController, AuditController], providers: [TenantService, WorkspaceGuard, WorkspacePermissionGuard], exports: [TenantService, WorkspaceGuard] })
export class TenantModule {}
