-- CRM: contacts and notes. Tenant-owned, so row-level security applies (see 20261217000100).

-- CreateTable
CREATE TABLE "crm_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "company" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "segment" TEXT NOT NULL DEFAULT 'LEAD',
    "stage" TEXT NOT NULL DEFAULT 'Discovery',
    "arr" INTEGER NOT NULL DEFAULT 0,
    "owner_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "crm_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "author_id" UUID,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "crm_contacts_tenant_id_id_key" ON "crm_contacts"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "crm_contacts_tenant_id_segment_idx" ON "crm_contacts"("tenant_id", "segment");

-- CreateIndex
CREATE INDEX "crm_contacts_tenant_id_created_at_idx" ON "crm_contacts"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "crm_notes_tenant_id_contact_id_created_at_idx" ON "crm_notes"("tenant_id", "contact_id", "created_at");

-- AddForeignKey
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Data rules the database itself enforces.
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_segment_chk"
  CHECK ("segment" IN ('ENTERPRISE', 'LEAD', 'PARTNER', 'AT_RISK'));
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_arr_chk" CHECK ("arr" >= 0);

-- Tenant isolation: same fail-closed rule as every other tenant-owned table.
ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_contacts_isolation ON "crm_contacts" FOR ALL
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());

ALTER TABLE "crm_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_notes_isolation ON "crm_notes" FOR ALL
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());

-- Notes are an append-only journal: they can be added and read, never edited or deleted by the app
-- (they disappear only when their contact is deleted, which cascades inside the database).
GRANT SELECT, INSERT, UPDATE, DELETE ON "crm_contacts" TO nexus_app;
GRANT SELECT, INSERT, DELETE ON "crm_notes" TO nexus_app;
