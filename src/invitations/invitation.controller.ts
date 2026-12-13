import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { AccessTokenGuard } from '../auth/auth.guard';
import { AuditService } from '../security/audit.service';
import { WorkspaceGuard, type WorkspaceRequest } from '../tenants/tenant.guard';
import { InvitationService } from './invitation.service';
class CreateInvitationDto { @IsOptional() @IsEmail() email?:string; @IsOptional() @IsString() phone?:string; @IsString() roleCode!:string; }
class AcceptInvitationDto { @IsString() token!:string; @IsOptional() @IsEmail() email?:string; @IsOptional() @IsString() phone?:string; @IsOptional() @IsString() @MinLength(8) password?:string; @IsOptional() @IsString() displayName?:string; }
@Controller('invitations')
export class InvitationController {
  constructor(private readonly invitations:InvitationService, private readonly audit:AuditService){}
  @UseGuards(AccessTokenGuard,WorkspaceGuard)
  @Post() async create(@Req() req:WorkspaceRequest,@Body() dto:CreateInvitationDto){const result=await this.invitations.create(req.user!.sub,req.workspace!.tenantId,dto);await this.audit.recordAudit({actorUserId:req.user!.sub,tenantId:req.workspace!.tenantId,action:'invitation.create',resourceType:'TenantInvitation',resourceId:result.id,correlationId:req.requestId,metadata:{roleCode:dto.roleCode}});return result;}
  @UseGuards(AccessTokenGuard,WorkspaceGuard)
  @Get() list(@Req() req:WorkspaceRequest){return this.invitations.list(req.user!.sub,req.workspace!.tenantId);}
  @UseGuards(AccessTokenGuard,WorkspaceGuard)
  @Post(':id/revoke') async revoke(@Req() req:WorkspaceRequest,@Param('id') id:string){const result=await this.invitations.revoke(req.user!.sub,req.workspace!.tenantId,id);await this.audit.recordAudit({actorUserId:req.user!.sub,tenantId:req.workspace!.tenantId,action:'invitation.revoke',resourceType:'TenantInvitation',resourceId:id,correlationId:req.requestId});return result;}
  @Post('accept') accept(@Body() dto:AcceptInvitationDto){return this.invitations.accept(dto);}
}
