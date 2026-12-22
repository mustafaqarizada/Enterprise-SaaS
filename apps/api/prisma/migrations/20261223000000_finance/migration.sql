-- Finance: invoices and expenses. Tenant-owned, so row-level security applies.

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "customer" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "amount_cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "issued_on" DATE NOT NULL,
    "due_on" DATE NOT NULL,
    "paid_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "vendor" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "amount_cents" INTEGER NOT NULL,
    "spent_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_number_key" ON "invoices"("tenant_id", "number");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_status_idx" ON "invoices"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_issued_on_idx" ON "invoices"("tenant_id", "issued_on");

-- CreateIndex
CREATE INDEX "expenses_tenant_id_spent_on_idx" ON "expenses"("tenant_id", "spent_on");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Data rules the database itself enforces.
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_status_chk"
  CHECK ("status" IN ('DRAFT', 'SENT', 'PAID', 'VOID'));
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_amount_chk" CHECK ("amount_cents" >= 0);
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_dates_chk" CHECK ("due_on" >= "issued_on");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_paid_chk"
  CHECK (("status" = 'PAID') = ("paid_on" IS NOT NULL));
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_chk"
  CHECK ("category" IN ('SOFTWARE', 'TRAVEL', 'PAYROLL', 'MARKETING', 'OFFICE', 'OTHER'));
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_amount_chk" CHECK ("amount_cents" >= 0);

-- Tenant isolation: same fail-closed rule as every other tenant-owned table.
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoices_isolation ON "invoices" FOR ALL
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());

ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "expenses" FORCE ROW LEVEL SECURITY;
CREATE POLICY expenses_isolation ON "expenses" FOR ALL
  USING ("tenant_id" = app_tenant_id()) WITH CHECK ("tenant_id" = app_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON "invoices" TO nexus_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "expenses" TO nexus_app;
