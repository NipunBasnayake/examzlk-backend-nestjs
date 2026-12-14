import * as argon2 from 'argon2';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  PLATFORM_SUPER_ADMIN_PERMISSIONS,
  PLATFORM_SUPER_ADMIN_ROLE,
} from './platform-admin.constants';
import { readBootstrapAdminConfig } from './bootstrap-admin.utils';

const prisma = new PrismaClient();

async function bootstrapAdmin() {
  const config = readBootstrapAdminConfig();

  const result = await prisma.$transaction(async (tx) => {
    const role = await tx.platformRole.upsert({
      where: { code: PLATFORM_SUPER_ADMIN_ROLE.code },
      update: { name: PLATFORM_SUPER_ADMIN_ROLE.name },
      create: PLATFORM_SUPER_ADMIN_ROLE,
    });

    for (const permission of PLATFORM_SUPER_ADMIN_PERMISSIONS) {
      const row = await tx.platformPermission.upsert({
        where: { code: permission.code },
        update: { description: permission.description },
        create: permission,
      });
      await tx.platformRolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: row.id } },
        update: {},
        create: { roleId: role.id, permissionId: row.id },
      });
    }

    const existingAdmin = await tx.platformRoleAssignment.findFirst({
      where: { platformRoleId: role.id, status: 'ACTIVE' },
      include: { user: { select: { normalizedEmail: true } } },
    });

    if (existingAdmin) {
      if (existingAdmin.user.normalizedEmail === config.email) {
        return { created: false, email: config.email };
      }
      throw new Error('Platform super-admin is already initialized. Refusing to create or replace another administrator.');
    }

    const existingUser = await tx.user.findUnique({
      where: { normalizedEmail: config.email },
      select: { id: true },
    });
    if (existingUser) {
      throw new Error('An account with BOOTSTRAP_ADMIN_EMAIL already exists. Review the account manually; bootstrap will not elevate an existing user.');
    }

    const passwordHash = await argon2.hash(config.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    const user = await tx.user.create({
      data: {
        email: config.email,
        normalizedEmail: config.email,
        status: 'ACTIVE',
        accountVerifiedAt: new Date(),
        profile: { create: { displayName: config.displayName, preferredLanguage: 'en', timezone: 'Asia/Colombo' } },
        credentials: {
          create: {
            type: 'PASSWORD',
            passwordHash,
            status: 'ACTIVE',
          },
        },
      },
    });

    const assignment = await tx.platformRoleAssignment.create({
      data: { userId: user.id, platformRoleId: role.id, status: 'ACTIVE' },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: user.id,
        action: 'PLATFORM_ADMIN_BOOTSTRAPPED',
        resourceType: 'PlatformRoleAssignment',
        resourceId: assignment.id,
        outcome: 'SUCCESS',
        metadata: { roleCode: role.code, source: 'one-time-bootstrap' },
      },
    });

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        type: 'PLATFORM_ADMIN_BOOTSTRAPPED',
        severity: 'CRITICAL',
        metadata: { roleCode: role.code, source: 'one-time-bootstrap' },
      },
    });

    return { created: true, email: config.email };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  if (result.created) {
    console.info(`Platform super-admin created for ${result.email}.`);
    console.info('The password was stored as an Argon2id hash and was not printed.');
    console.info('Immediately set BOOTSTRAP_ADMIN_ENABLED=false and remove the bootstrap password from .env.');
  } else {
    console.info(`Platform super-admin ${result.email} is already initialized; no changes were made.`);
  }
}

bootstrapAdmin()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown bootstrap failure';
    console.error(`Platform admin bootstrap failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
