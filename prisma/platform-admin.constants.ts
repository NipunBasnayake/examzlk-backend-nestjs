export const PLATFORM_SUPER_ADMIN_ROLE = {
  code: 'PLATFORM_SUPER_ADMIN',
  name: 'Platform Super Administrator',
} as const;

export const PLATFORM_SUPER_ADMIN_PERMISSIONS = [
  { code: 'platform.admin.access', description: 'Access platform administration' },
  { code: 'platform.users.manage', description: 'Manage global user accounts' },
  { code: 'platform.tenants.manage', description: 'Manage all platform tenants' },
  { code: 'platform.billing.manage', description: 'Manage platform billing settings' },
  { code: 'platform.audit.read', description: 'Read platform-wide audit records' },
  { code: 'platform.security.manage', description: 'Manage platform security controls' },
  { code: 'platform.settings.manage', description: 'Manage global platform settings' },
] as const;
