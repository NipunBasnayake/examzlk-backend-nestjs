import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AcademicController } from './academic.controller';
import { AcademicService } from './academic.service';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AcademicPermissionGuard } from './academic-permission.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
@Module({ imports: [JwtModule.register({})], controllers: [AcademicController], providers: [AcademicService, WorkspaceGuard, AccessTokenGuard, WorkspacePermissionGuard] })
export class AcademicModule {}
