import { PrismaClient } from '@prisma/client';
import {
  PLATFORM_SUPER_ADMIN_PERMISSIONS,
  PLATFORM_SUPER_ADMIN_ROLE,
} from './platform-admin.constants';

const prisma = new PrismaClient();
const permissions = [
  ['tenant.read', 'View tenant context'], ['tenant.manage', 'Manage tenant settings'], ['membership.manage', 'Manage tenant memberships'],
  ['branch.read', 'View branches'], ['subject.read', 'View subjects'], ['subject.manage', 'Manage subjects'], ['class.read', 'View classes'], ['class.manage', 'Manage classes'], ['examination.read', 'View examinations'], ['examination.manage', 'Manage examinations'],
  ['question.read', 'View question bank'], ['question.create', 'Create questions'], ['question.update', 'Update draft questions'], ['question.archive', 'Archive questions'], ['question.review', 'Review questions'], ['question.answer.read', 'View answer keys and marking schemes'], ['question.import', 'Import questions'], ['question.export', 'Export questions'], ['topic.manage', 'Manage subject topics'], ['paper.read', 'View assessment papers'], ['paper.create', 'Create assessment papers'], ['paper.update', 'Edit draft assessment papers'], ['paper.publish', 'Publish validated assessment papers'], ['paper.archive', 'Archive assessment papers'], ['audit.read', 'View tenant audit and security events'],
  ['marking.manage', 'Manage marking tasks'], ['results.read', 'View results'], ['results.workspace.read', 'View published results across the workspace'], ['results.publish', 'Publish verified examination results'], ['analytics.read', 'View analytics'],
  ['student.read', 'View student profiles and class rosters'], ['student.results.read', 'View the authenticated student’s own published results'], ['student.manage', 'Create, update and archive student profiles'], ['enrollment.manage', 'Manage student class enrolments'],
] as const;
const roles = [
  ['TENANT_OWNER', 'Tenant Owner', permissions.map(([code]) => code)],
  ['TENANT_ADMIN', 'Tenant Admin', permissions.map(([code]) => code)],
  ['TEACHER', 'Teacher', ['tenant.read', 'branch.read', 'subject.read', 'class.read', 'examination.read', 'examination.manage', 'question.read', 'paper.read', 'paper.create', 'paper.update', 'marking.manage', 'results.read', 'results.workspace.read', 'student.read']],
  ['ASSISTANT_TEACHER', 'Assistant Teacher', ['tenant.read', 'subject.read', 'class.read', 'question.read', 'results.read']],
  ['QUESTION_REVIEWER', 'Question Reviewer', ['tenant.read', 'subject.read', 'question.read', 'question.review', 'question.answer.read']],
  ['DEMONSTRATOR', 'Demonstrator', ['tenant.read', 'subject.read', 'class.read']],
  ['BRANCH_MANAGER', 'Branch Manager', ['tenant.read', 'branch.read', 'class.read', 'examination.read', 'examination.manage', 'paper.read', 'results.read', 'results.workspace.read', 'student.read']],
  ['CLASS_COORDINATOR', 'Class Coordinator', ['tenant.read', 'class.read', 'results.read', 'results.workspace.read', 'student.read']],
  ['STUDENT', 'Student', ['tenant.read', 'results.read', 'student.results.read']],
] as const;

async function main() {
  const permissionRows = new Map<string, string>();
  for (const [code, description] of permissions) permissionRows.set(code, (await prisma.permission.upsert({ where: { code }, update: { description }, create: { code, description } })).id);
  for (const [code, name, rolePermissions] of roles) {
    const role = await prisma.role.upsert({ where: { code }, update: { name, isSystem: true, status: 'ACTIVE' }, create: { code, name, isSystem: true } });
    for (const permissionCode of rolePermissions) await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: permissionRows.get(permissionCode)! } }, update: {}, create: { roleId: role.id, permissionId: permissionRows.get(permissionCode)! } });
  }
  for (const code of ['PLATFORM_SUPPORT', 'PLATFORM_OPERATIONS', 'PLATFORM_SECURITY']) {
    await prisma.platformRole.upsert({ where: { code }, update: {}, create: { code, name: code.replace('PLATFORM_', 'Platform ') } });
  }

  const platformAdminRole = await prisma.platformRole.upsert({
    where: { code: PLATFORM_SUPER_ADMIN_ROLE.code },
    update: { name: PLATFORM_SUPER_ADMIN_ROLE.name },
    create: PLATFORM_SUPER_ADMIN_ROLE,
  });
  for (const permission of PLATFORM_SUPER_ADMIN_PERMISSIONS) {
    const row = await prisma.platformPermission.upsert({
      where: { code: permission.code },
      update: { description: permission.description },
      create: permission,
    });
    await prisma.platformRolePermission.upsert({
      where: { roleId_permissionId: { roleId: platformAdminRole.id, permissionId: row.id } },
      update: {},
      create: { roleId: platformAdminRole.id, permissionId: row.id },
    });
  }
}
main().finally(() => prisma.$disconnect());
