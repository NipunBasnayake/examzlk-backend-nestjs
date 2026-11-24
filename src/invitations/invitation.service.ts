import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { createHash, randomBytes } from 'crypto';
import * as argon2 from 'argon2';
@Injectable()
export class InvitationService {
  constructor(private readonly prisma: PrismaService) {}
  private digest(token:string){return createHash('sha256').update(token).digest('hex');}
  async create(userId:string, tenantId:string, input:{email?:string;phone?:string;roleCode:string}) { const email=input.email?.trim().toLowerCase(); const phone=input.phone?.replace(/[\s()-]/g,''); if(!email&&!phone) throw new ConflictException('An email or phone is required'); const admin=await this.prisma.tenantMembership.findFirst({where:{tenantId,userId,status:'ACTIVE',assignments:{some:{status:'ACTIVE',role:{code:{in:['TENANT_OWNER','TENANT_ADMIN']}}}}}}); if(!admin)throw new ForbiddenException('Tenant administration permission required'); const role=await this.prisma.role.findUnique({where:{code:input.roleCode}});if(!role)throw new NotFoundException('Role not found');const existing=await this.prisma.tenantInvitation.findFirst({where:{tenantId,normalizedContact:email??phone!,status:'PENDING',expiresAt:{gt:new Date()}}});if(existing)throw new ConflictException('An active invitation already exists for this contact');const raw=randomBytes(32).toString('base64url');const invitation=await this.prisma.tenantInvitation.create({data:{tenantId,inviterId:userId,email,phone,normalizedContact:email??phone!,tokenDigest:this.digest(raw),proposedRoleId:role.id,expiresAt:new Date(Date.now()+7*86400_000)}});return {id:invitation.id,status:invitation.status,expiresAt:invitation.expiresAt,invitationToken:process.env.EXPOSE_DEVELOPMENT_TOKENS==='true'?raw:undefined}; }
  list(userId:string,tenantId:string){return this.prisma.tenantInvitation.findMany({where:{tenantId,tenant:{memberships:{some:{userId,status:'ACTIVE',assignments:{some:{status:'ACTIVE',role:{code:{in:['TENANT_OWNER','TENANT_ADMIN']}}}}}}}},orderBy:{createdAt:'desc'},select:{id: true,email:true,phone:true,status:true,expiresAt:true,createdAt:true,acceptedAt:true}});}
  async revoke(userId:string,tenantId:string,id:string){const admin=await this.prisma.tenantMembership.findFirst({where:{tenantId,userId,status:'ACTIVE',assignments:{some:{status:'ACTIVE',role:{code:'TENANT_OWNER'}}}}});if(!admin)throw new ForbiddenException('Tenant owner permission required');return this.prisma.tenantInvitation.update({where:{id},data:{status:'REVOKED',revokedAt:new Date()}});}
  async accept(input:{token:string;email?:string;phone?:string;password?:string;displayName?:string}) {
    const invitation = await this.prisma.tenantInvitation.findUnique({ where: { tokenDigest: this.digest(input.token) }, include: { proposedRole: true } });
    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) throw new NotFoundException('Invitation is invalid or expired');
    const contact = input.email?.trim().toLowerCase() ?? input.phone?.replace(/[\s()-]/g, '');
    if (!contact || contact !== invitation.normalizedContact) throw new ForbiddenException('Invitation contact does not match');
    let user = await this.prisma.user.findFirst({ where: { OR: [{ normalizedEmail: invitation.email }, { normalizedPhone: invitation.phone }] } });
    if (user && user.status !== 'ACTIVE') throw new ForbiddenException('Invitation account is not active');
    if (!user) {
      if (!input.password) throw new ConflictException('A password is required for a new account');
      user = await this.prisma.user.create({ data: { email: invitation.email, normalizedEmail: invitation.email, phone: invitation.phone, normalizedPhone: invitation.phone, status: 'ACTIVE', accountVerifiedAt: new Date(), profile: { create: { displayName: input.displayName } }, credentials: { create: { type: 'PASSWORD', passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }) } } } });
    }
    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.tenantMembership.upsert({ where: { tenantId_userId: { tenantId: invitation.tenantId, userId: user!.id } }, update: { status: 'ACTIVE', joinedAt: new Date(), removedAt: null }, create: { tenantId: invitation.tenantId, userId: user!.id, status: 'ACTIVE', joinedAt: new Date() } });
      await tx.roleAssignment.upsert({ where: { tenantId_membershipId_roleId: { tenantId: invitation.tenantId, membershipId: membership.id, roleId: invitation.proposedRoleId! } }, update: { status: 'ACTIVE', revokedAt: null }, create: { tenantId: invitation.tenantId, membershipId: membership.id, roleId: invitation.proposedRoleId! } });
      await tx.tenantInvitation.update({ where: { id: invitation.id }, data: { status: 'ACCEPTED', acceptedAt: new Date(), acceptedMembershipId: membership.id } });
      return { userId: user!.id, tenantId: invitation.tenantId, membershipId: membership.id };
    });
  }
}
