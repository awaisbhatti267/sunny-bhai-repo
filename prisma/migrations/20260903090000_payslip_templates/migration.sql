CREATE TABLE IF NOT EXISTS "PayslipTemplate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "variables" TEXT,
    "referenceUrl" TEXT,
    "referenceName" TEXT,
    "referenceType" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PayslipTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PayslipTemplate_companyId_isActive_idx"
  ON "PayslipTemplate"("companyId", "isActive");

ALTER TABLE "PayslipTemplate"
  ADD CONSTRAINT "PayslipTemplate_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;