import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessTokenGuard } from '../auth/auth.guard';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { RequireWorkspacePermissions, WorkspacePermissionGuard } from '../tenants/workspace-permission.guard';
import { TopicDto, UpdateTopicDto } from './question.dto';
import { TopicService } from './topic.service';

@Controller('topics')
@UseGuards(AccessTokenGuard, WorkspaceGuard, WorkspacePermissionGuard)
export class TopicController {
  constructor(private readonly topics: TopicService) {}
  @Get()
  @RequireWorkspacePermissions('question.read')
  list(@Req() req: WorkspaceRequest, @Query('subjectId') subjectId?: string) {
    return this.topics.list(req.workspace!.tenantId, subjectId);
  }
  @Post()
  @RequireWorkspacePermissions('topic.manage')
  create(@Req() req: WorkspaceRequest, @Body() dto: TopicDto) {
    return this.topics.create(req.workspace!.tenantId, dto);
  }
  @Patch(':id')
  @RequireWorkspacePermissions('topic.manage')
  update(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateTopicDto) {
    return this.topics.update(req.workspace!.tenantId, id, dto);
  }
  @Delete(':id')
  @RequireWorkspacePermissions('topic.manage')
  archive(@Req() req: WorkspaceRequest, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.topics.archive(req.workspace!.tenantId, id);
  }
}
