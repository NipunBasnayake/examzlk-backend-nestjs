import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TenantController } from './tenant.controller';
import { TenantService } from './tenant.service';
import { WorkspaceGuard } from './tenant.guard';
@Module({ imports: [JwtModule.register({})], controllers: [TenantController], providers: [TenantService, WorkspaceGuard], exports: [TenantService, WorkspaceGuard] })
export class TenantModule {}
