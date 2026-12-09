import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../tenants/tenant.guard';
import { WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { QuestionController } from './question.controller';
import { TopicController } from './topic.controller';
import { QuestionService } from './question.service';
import { TopicService } from './topic.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [QuestionController, TopicController],
  providers: [QuestionService, TopicService, WorkspaceGuard, AccessTokenGuard, WorkspacePermissionGuard],
})
export class QuestionModule {}
