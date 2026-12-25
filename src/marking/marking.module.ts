import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { MarkingController } from './marking.controller';
import { MarkingService } from './marking.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [MarkingController],
  providers: [MarkingService, AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard],
})
export class MarkingModule {}
