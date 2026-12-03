import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { WorkspaceRequest } from '../tenants/tenant.guard';

const WORKSPACE_PERMISSIONS_KEY = 'workspacePermissions';
export const RequireWorkspacePermissions = (...permissions: string[]) => SetMetadata(WORKSPACE_PERMISSIONS_KEY, permissions);

@Injectable()
export class WorkspacePermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(WORKSPACE_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]) ?? [];
    if (!required.length) return true;
    const request = context.switchToHttp().getRequest<WorkspaceRequest>();
    const granted = new Set(request.workspace?.permissions ?? []);
    if (required.some((permission) => !granted.has(permission))) throw new ForbiddenException('Workspace permission required');
    return true;
  }
}
