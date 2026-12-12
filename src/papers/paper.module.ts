import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { PaperController } from './paper.controller';
import { PaperService } from './paper.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [PaperController],
  providers: [PaperService, WorkspaceGuard, AccessTokenGuard, WorkspacePermissionGuard],
})
export class PaperModule {}
