INSERT INTO "Permission" ("id", "code", "description") VALUES
  (gen_random_uuid(), 'results.publish', 'Publish verified examination results'),
  (gen_random_uuid(), 'results.workspace.read', 'View published results across the workspace'),
  (gen_random_uuid(), 'student.results.read', 'View the authenticated student own published results')
ON CONFLICT ("code") DO UPDATE SET "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."code" = 'results.publish'
WHERE role."code" IN ('TENANT_OWNER', 'TENANT_ADMIN')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."code" = 'results.workspace.read'
WHERE role."code" IN ('TENANT_OWNER', 'TENANT_ADMIN', 'TEACHER', 'BRANCH_MANAGER', 'CLASS_COORDINATOR')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."code" = 'student.results.read'
WHERE role."code" = 'STUDENT'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
