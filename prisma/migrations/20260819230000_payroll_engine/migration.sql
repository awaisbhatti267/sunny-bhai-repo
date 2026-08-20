-- Payroll engine: schedules, OT settings, tax, adjustments, audit

ALTER TABLE "LeaveRequest" ADD COLUMN IF NOT EXISTS "approvedPayImpact" TEXT;
ALTER TABLE "LeaveRequest" ADD COLUMN IF NOT EXISTS "hrOverrideReason" TEXT;

ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "workScheduleId" TEXT;

ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "breakdownJson" TEXT;

CREATE TABLE IF NOT EXISTS "WorkSchedule" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default',
    "startTime" TEXT NOT NULL DEFAULT '09:30',
    "endTime" TEXT NOT NULL DEFAULT '17:00',
    "breakMinutes" INTEGER NOT NULL DEFAULT 50,
    "workingDays" TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
    "isNightShift" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WorkSchedule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OvertimeSettings" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'FIXED_HOURLY',
    "fixedHourlyRate" DOUBLE PRECISION NOT NULL DEFAULT 300,
    "salaryMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "weekdayRate" DOUBLE PRECISION,
    "weekendRate" DOUBLE PRECISION,
    "holidayRate" DOUBLE PRECISION,
    "minOtMinutes" INTEGER NOT NULL DEFAULT 15,
    "roundingMinutes" INTEGER NOT NULL DEFAULT 1,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "autoApproveUnderMinutes" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "OvertimeSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "TaxSettings" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'PROGRESSIVE',
    "flatRate" DOUBLE PRECISION,
    "fixedMonthlyTax" DOUBLE PRECISION,
    "taxFreeThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bracketsJson" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TaxSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OvertimeRecord" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "otMinutes" INTEGER NOT NULL,
    "otRate" DOUBLE PRECISION NOT NULL,
    "otAmount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewerUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OvertimeRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PayrollAdjustment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayrollAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PayrollAuditLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "action" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "userId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayrollAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OvertimeSettings_companyId_key" ON "OvertimeSettings"("companyId");
CREATE UNIQUE INDEX IF NOT EXISTS "TaxSettings_companyId_key" ON "TaxSettings"("companyId");
CREATE UNIQUE INDEX IF NOT EXISTS "OvertimeRecord_attendanceId_key" ON "OvertimeRecord"("attendanceId");
CREATE UNIQUE INDEX IF NOT EXISTS "OvertimeRecord_employeeId_date_key" ON "OvertimeRecord"("employeeId", "date");
CREATE INDEX IF NOT EXISTS "WorkSchedule_companyId_isDefault_idx" ON "WorkSchedule"("companyId", "isDefault");
CREATE INDEX IF NOT EXISTS "OvertimeRecord_companyId_status_date_idx" ON "OvertimeRecord"("companyId", "status", "date");
CREATE INDEX IF NOT EXISTS "PayrollAdjustment_companyId_year_month_idx" ON "PayrollAdjustment"("companyId", "year", "month");
CREATE INDEX IF NOT EXISTS "PayrollAdjustment_employeeId_year_month_idx" ON "PayrollAdjustment"("employeeId", "year", "month");
CREATE INDEX IF NOT EXISTS "PayrollAuditLog_companyId_createdAt_idx" ON "PayrollAuditLog"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "PayrollAuditLog_entityType_entityId_idx" ON "PayrollAuditLog"("entityType", "entityId");

ALTER TABLE "Employee" ADD CONSTRAINT "Employee_workScheduleId_fkey" FOREIGN KEY ("workScheduleId") REFERENCES "WorkSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WorkSchedule" ADD CONSTRAINT "WorkSchedule_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OvertimeSettings" ADD CONSTRAINT "OvertimeSettings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaxSettings" ADD CONSTRAINT "TaxSettings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OvertimeRecord" ADD CONSTRAINT "OvertimeRecord_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OvertimeRecord" ADD CONSTRAINT "OvertimeRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OvertimeRecord" ADD CONSTRAINT "OvertimeRecord_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "Attendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollAuditLog" ADD CONSTRAINT "PayrollAuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
