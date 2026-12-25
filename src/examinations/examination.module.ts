import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { ExaminationController } from './examination.controller';
import { ExaminationService } from './examination.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [ExaminationController],
  providers: [ExaminationService, AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard],
})
export class ExaminationModule {}
