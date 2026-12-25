import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { StudentExamController } from './student-exam.controller';
import { StudentExamService } from './student-exam.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [StudentExamController],
  providers: [StudentExamService, AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard],
})
export class StudentExamModule {}
