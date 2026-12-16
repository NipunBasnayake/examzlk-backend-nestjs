import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [StudentController],
  providers: [StudentService, AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard],
  exports: [StudentService],
})
export class StudentModule {}
