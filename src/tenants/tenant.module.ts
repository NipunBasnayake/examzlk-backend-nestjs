import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TenantController } from './tenant.controller';
import { TenantService } from './tenant.service';
import { WorkspaceGuard } from './tenant.guard';
import { WorkspacePermissionGuard } from './workspace-permission.guard';
import { AuditController } from './audit.controller';
import { AccessTokenGuard } from '../auth/auth.guard';
@Module({ imports: [JwtModule.register({})], controllers: [TenantController, AuditController], providers: [TenantService, WorkspaceGuard, WorkspacePermissionGuard, AccessTokenGuard], exports: [TenantService, WorkspaceGuard] })
export class TenantModule {}
