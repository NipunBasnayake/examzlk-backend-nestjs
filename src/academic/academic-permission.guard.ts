import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { WorkspaceRequest } from '../tenants/tenant.guard';
export const ACADEMIC_PERMISSION_KEY = 'academic.permission';
export const RequireAcademicPermission = (permission: string) => SetMetadata(ACADEMIC_PERMISSION_KEY, permission);
@Injectable()
export class AcademicPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const permission = this.reflector.getAllAndOverride<string>(ACADEMIC_PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    if (!permission) return true;
    const request = context.switchToHttp().getRequest<WorkspaceRequest>();
    if (!request.workspace?.permissions.includes(permission)) throw new ForbiddenException('Academic management permission required');
    return true;
  }
}
