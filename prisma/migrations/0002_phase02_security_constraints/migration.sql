CREATE UNIQUE INDEX "TenantInvitation_active_contact_unique"
ON "TenantInvitation" ("tenantId", "normalizedContact")
WHERE "status" = 'PENDING';

CREATE OR REPLACE FUNCTION "reject_audit_mutation"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'immutable security/audit records cannot be changed';
END;
$$;

CREATE TRIGGER "AuditLog_immutable"
BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION "reject_audit_mutation"();

CREATE TRIGGER "SecurityEvent_immutable"
BEFORE UPDATE OR DELETE ON "SecurityEvent"
FOR EACH ROW EXECUTE FUNCTION "reject_audit_mutation"();
