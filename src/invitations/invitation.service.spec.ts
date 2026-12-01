import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { InvitationService } from './invitation.service';

describe('InvitationService authorization', () => {
  it('does not allow tenant administrators to invite privileged tenant roles', async () => {
    const prisma = {
      tenantMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1' }) },
      role: { findUnique: jest.fn() },
    };
    const service = new InvitationService(prisma as unknown as PrismaService);

    await expect(service.create('user-1', 'tenant-1', {
      email: 'owner@example.com',
      roleCode: 'TENANT_OWNER',
    })).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.role.findUnique).not.toHaveBeenCalled();
  });

  it('scopes invitation revocation to the selected tenant and pending invitations', async () => {
    const prisma = {
      tenantMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'owner-membership' }) },
      tenantInvitation: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    };
    const service = new InvitationService(prisma as unknown as PrismaService);

    await expect(service.revoke('owner-1', 'tenant-1', 'invitation-from-other-tenant'))
      .rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.tenantInvitation.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'invitation-from-other-tenant', tenantId: 'tenant-1', status: 'PENDING' },
    }));
  });
});
