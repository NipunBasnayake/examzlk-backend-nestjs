import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { createHash, randomBytes } from 'crypto';
import * as argon2 from 'argon2';

const INVITABLE_ROLE_CODES = new Set([
  'TEACHER',
  'ASSISTANT_TEACHER',
  'DEMONSTRATOR',
  'BRANCH_MANAGER',
  'CLASS_COORDINATOR',
  'STUDENT',
]);

@Injectable()
export class InvitationService {
  constructor(private readonly prisma: PrismaService) {}

  private digest(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  async create(userId: string, tenantId: string, input: { email?: string; phone?: string; roleCode: string }) {
    const email = input.email?.trim().toLowerCase();
    const phone = input.phone?.replace(/[\s()-]/g, '');
    if (!email && !phone) throw new ConflictException('An email or phone is required');

    const admin = await this.prisma.tenantMembership.findFirst({
      where: { tenantId, userId, status: 'ACTIVE', assignments: { some: { status: 'ACTIVE', role: { code: { in: ['TENANT_OWNER', 'TENANT_ADMIN'] } } } } },
    });
    if (!admin) throw new ForbiddenException('Tenant administration permission required');

    if (!INVITABLE_ROLE_CODES.has(input.roleCode)) {
      throw new ForbiddenException('This role cannot be assigned through an invitation');
    }
    const role = await this.prisma.role.findUnique({ where: { code: input.roleCode } });
    if (!role || role.status !== 'ACTIVE' || role.tenantId !== null) throw new NotFoundException('Role not found');

    const normalizedContact = email ?? phone!;
    const existing = await this.prisma.tenantInvitation.findFirst({
      where: { tenantId, normalizedContact, status: 'PENDING', expiresAt: { gt: new Date() } },
    });
    if (existing) throw new ConflictException('An active invitation already exists for this contact');

    const raw = randomBytes(32).toString('base64url');
    const invitation = await this.prisma.tenantInvitation.create({
      data: {
        tenantId, inviterId: userId, email, phone, normalizedContact,
        tokenDigest: this.digest(raw), proposedRoleId: role.id,
        expiresAt: new Date(Date.now() + 7 * 86400_000),
      },
    });
    return {
      id: invitation.id,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      invitationToken: process.env.EXPOSE_DEVELOPMENT_TOKENS === 'true' ? raw : undefined,
    };
  }

  list(userId: string, tenantId: string) {
    return this.prisma.tenantInvitation.findMany({
      where: {
        tenantId,
        tenant: { memberships: { some: { userId, status: 'ACTIVE', assignments: { some: { status: 'ACTIVE', role: { code: { in: ['TENANT_OWNER', 'TENANT_ADMIN'] } } } } } } },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, phone: true, status: true, expiresAt: true, createdAt: true, acceptedAt: true },
    });
  }

  async revoke(userId: string, tenantId: string, id: string) {
    const owner = await this.prisma.tenantMembership.findFirst({
      where: { tenantId, userId, status: 'ACTIVE', assignments: { some: { status: 'ACTIVE', role: { code: 'TENANT_OWNER' } } } },
    });
    if (!owner) throw new ForbiddenException('Tenant owner permission required');
    const revoked = await this.prisma.tenantInvitation.updateMany({
      where: { id, tenantId, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
    if (revoked.count !== 1) throw new NotFoundException('Pending invitation not found in this workspace');
    return { revoked: true };
  }

  async accept(input: { token: string; email?: string; phone?: string; password?: string; displayName?: string }) {
    const invitation = await this.prisma.tenantInvitation.findUnique({
      where: { tokenDigest: this.digest(input.token) },
      include: { proposedRole: true, tenant: true },
    });
    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date() || invitation.tenant.status !== 'ACTIVE') {
      throw new NotFoundException('Invitation is invalid or expired');
    }
    if (!invitation.proposedRole || !INVITABLE_ROLE_CODES.has(invitation.proposedRole.code) || invitation.proposedRole.status !== 'ACTIVE' || invitation.proposedRole.tenantId !== null) {
      throw new ForbiddenException('The invitation role is no longer assignable');
    }

    const email = input.email?.trim().toLowerCase();
    const phone = input.phone?.replace(/[\s()-]/g, '');
    const contact = email ?? phone;
    if (!contact || contact !== invitation.normalizedContact) {
      throw new ForbiddenException('Invitation contact does not match');
    }

    const userWhere = invitation.email
      ? { normalizedEmail: invitation.email }
      : { normalizedPhone: invitation.phone! };
    const existingUser = await this.prisma.user.findFirst({ where: userWhere });
    if (existingUser && existingUser.status !== 'ACTIVE') throw new ForbiddenException('Invitation account is not active');
    if (!existingUser && !input.password) throw new ConflictException('A password is required for a new account');
    const passwordHash = !existingUser && input.password
      ? await argon2.hash(input.password, { type: argon2.argon2id })
      : undefined;

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.tenantInvitation.updateMany({
        where: { id: invitation.id, status: 'PENDING', expiresAt: { gt: new Date() } },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new NotFoundException('Invitation is invalid or expired');

      let user = await tx.user.findFirst({ where: userWhere });
      if (!user) {
        user = await tx.user.create({
          data: {
            email: invitation.email, normalizedEmail: invitation.email,
            phone: invitation.phone, normalizedPhone: invitation.phone,
            status: 'ACTIVE', accountVerifiedAt: new Date(),
            profile: { create: { displayName: input.displayName } },
            credentials: { create: { type: 'PASSWORD', passwordHash: passwordHash! } },
          },
        });
      } else if (user.status !== 'ACTIVE') {
        throw new ForbiddenException('Invitation account is not active');
      }

      const membership = await tx.tenantMembership.upsert({
        where: { tenantId_userId: { tenantId: invitation.tenantId, userId: user.id } },
        update: { status: 'ACTIVE', joinedAt: new Date(), removedAt: null },
        create: { tenantId: invitation.tenantId, userId: user.id, status: 'ACTIVE', joinedAt: new Date() },
      });
      await tx.roleAssignment.upsert({
        where: { tenantId_membershipId_roleId: { tenantId: invitation.tenantId, membershipId: membership.id, roleId: invitation.proposedRoleId! } },
        update: { status: 'ACTIVE', revokedAt: null },
        create: { tenantId: invitation.tenantId, membershipId: membership.id, roleId: invitation.proposedRoleId! },
      });
      await tx.tenantInvitation.update({
        where: { id: invitation.id },
        data: { acceptedMembershipId: membership.id },
      });
      return { userId: user.id, tenantId: invitation.tenantId, membershipId: membership.id };
    });
  }
}
