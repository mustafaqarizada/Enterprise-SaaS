-- Tenant isolation, least-privilege grants and an append-only audit log.
--
-- Hand-written (Prisma cannot model policies, grants or triggers). Every future migration that
-- adds a tenant-owned table must do the same three things: ENABLE + FORCE row-level security,
-- add a tenant_id policy, and GRANT only the privileges the API needs to `nexus_app`.

-- The API connects as `nexus_app`. Create it first with: npm run db:provision
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
    RAISE EXCEPTION 'Role nexus_app does not exist. Run "npm run db:provision" before migrating.';
  END IF;
END
$$;

-- Emails are stored lowercase so uniqueness is case-insensitive.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase_chk" CHECK ("email" = lower("email"));

-- Request context. The API sets these inside each transaction with
-- set_config('app.tenant_id', ..., true), so values never leak between pooled connections.
-- Missing or empty context yields NULL, which matches no row: the policies fail closed.
CREATE FUNCTION app_tenant_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

CREATE FUNCTION app_user_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

-- FORCE makes the policies apply to the table owner as well, not only to nexus_app.
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenants" FORCE ROW LEVEL SECURITY;
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;

-- tenants: visible when it is the current tenant, or when the current user belongs to it
-- (lets a signed-in user list their own tenants before choosing one).
-- To create a tenant, set app.tenant_id to the new tenant's id first, then INSERT it.
CREATE POLICY tenants_select ON "tenants" FOR SELECT
  USING (
    "id" = app_tenant_id()
    OR EXISTS (
      SELECT 1 FROM "memberships" m
      WHERE m."tenant_id" = "tenants"."id" AND m."user_id" = app_user_id()
    )
  );
CREATE POLICY tenants_insert ON "tenants" FOR INSERT WITH CHECK ("id" = app_tenant_id());
CREATE POLICY tenants_update ON "tenants" FOR UPDATE
  USING ("id" = app_tenant_id()) WITH CHECK ("id" = app_tenant_id());

-- roles: strictly the current tenant.
CREATE POLICY roles_isolation ON "roles" FOR ALL
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());

-- memberships: writes only in the current tenant; reads also allow a user to see their own rows.
CREATE POLICY memberships_select ON "memberships" FOR SELECT
  USING ("tenant_id" = app_tenant_id() OR "user_id" = app_user_id());
CREATE POLICY memberships_insert ON "memberships" FOR INSERT
  WITH CHECK ("tenant_id" = app_tenant_id());
CREATE POLICY memberships_update ON "memberships" FOR UPDATE
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());
CREATE POLICY memberships_delete ON "memberships" FOR DELETE
  USING ("tenant_id" = app_tenant_id());

-- audit_logs: read and append within the current tenant. No UPDATE or DELETE policy exists.
CREATE POLICY audit_logs_select ON "audit_logs" FOR SELECT USING ("tenant_id" = app_tenant_id());
CREATE POLICY audit_logs_insert ON "audit_logs" FOR INSERT WITH CHECK ("tenant_id" = app_tenant_id());

-- Least-privilege grants for the API role. Nothing is granted by default.
-- users is a global identity table: no row-level security, and the API can never DELETE from it.
GRANT USAGE ON SCHEMA public TO nexus_app;
GRANT SELECT, INSERT, UPDATE ON "tenants" TO nexus_app;
GRANT SELECT, INSERT, UPDATE ON "users" TO nexus_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "roles" TO nexus_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "memberships" TO nexus_app;
GRANT SELECT, INSERT ON "audit_logs" TO nexus_app;
GRANT USAGE, SELECT ON SEQUENCE "audit_logs_id_seq" TO nexus_app;

-- Defence in depth: even the owner or a superuser cannot edit or remove audit rows.
CREATE FUNCTION audit_logs_block_mutation() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    RAISE EXCEPTION 'audit_logs is append-only' USING ERRCODE = '42501';
  END
  $$;

CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();

CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_block_mutation();
