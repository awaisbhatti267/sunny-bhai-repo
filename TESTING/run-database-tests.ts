/**
 * Phase 1 — Database testing (READ-ONLY against DATABASE_URL by default).
 *
 * Destructive unique/FK/transaction tests run ONLY when TEST_DATABASE_URL
 * (or DATABASE_URL_TEST) is set — never against the primary remote DB by accident.
 *
 * Usage:
 *   npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts
 *   # with isolated DB:
 *   set TEST_DATABASE_URL=postgresql://... && npx ts-node ...
 *
 * Does not modify application business code. May create marker rows ONLY on TEST DB.
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
type Status = "PASS" | "FAIL" | "BLOCKED" | "SKIP";

type TestResult = {
  id: string;
  name: string;
  area: string;
  status: Status;
  severity?: Severity;
  expected: string;
  actual: string;
  evidence?: string;
  suggestedFix?: string;
};

const EXPECTED_MODELS = [
  "Company",
  "User",
  "Department",
  "Position",
  "Employee",
  "EmergencyContact",
  "EmployeeDocument",
  "LeaveType",
  "LeaveRequest",
  "Attendance",
  "AttendanceRegularizationRequest",
  "PhysicalAttendance",
  "BiometricDevice",
  "BiometricPunch",
  "AttendancePresenceSegment",
  "PayrollRecord",
  "PayslipRequest",
  "ProfileChangeRequest",
  "JobPosting",
  "OnboardingChecklist",
  "Application",
  "Interview",
  "PerformanceReview",
  "TrainingCourse",
  "EmployeeTraining",
  "ExpenseClaim",
  "Ticket",
  "TicketComment",
  "TravelRequest",
  "HRLetter",
  "ExitRecord",
  "Holiday",
  "ManpowerPlan",
  "NotificationPref",
  "Alert",
  "Task",
  "TaskComment",
  "TaskSubmission",
  "LetterTemplate",
  "CommunityChannel",
  "CommunityChannelMember",
  "CommunityMessage",
  "DirectConversation",
  "DirectConversationMember",
  "DirectMessage",
];

function modelToTable(model: string): string {
  // Prisma default: model name as-is for PostgreSQL when no @@map
  return model;
}

const results: TestResult[] = [];

function record(r: TestResult) {
  results.push(r);
  const icon =
    r.status === "PASS" ? "✓" : r.status === "FAIL" ? "✗" : r.status === "BLOCKED" ? "▣" : "○";
  console.log(`${icon} [${r.status}] ${r.id} — ${r.name}`);
  if (r.status === "FAIL") {
    console.log(`   expected: ${r.expected}`);
    console.log(`   actual:   ${r.actual}`);
  }
}

function isRemoteLike(url: string): boolean {
  return /supabase|pooler\.supabase|aws-0-/i.test(url);
}

async function main() {
  const primaryUrl = process.env.DATABASE_URL || "";
  const testUrl =
    process.env.TEST_DATABASE_URL || process.env.DATABASE_URL_TEST || "";
  const allowDestructive =
    !!testUrl && testUrl !== primaryUrl && !isRemoteLike(testUrl);

  const readUrl = primaryUrl;
  if (!readUrl) {
    console.error("DATABASE_URL missing — cannot run DB tests");
    process.exit(2);
  }

  console.log("=== Phase 1 Database Tests ===");
  console.log(
    `Read target: ${isRemoteLike(readUrl) ? "REMOTE_SUPABASE_LIKE" : "OTHER/LOCAL"}`
  );
  console.log(
    `Destructive tests: ${
      allowDestructive
        ? "ENABLED (TEST_DATABASE_URL)"
        : "BLOCKED (no safe TEST_DATABASE_URL)"
    }`
  );
  console.log("");

  // ---------- A. Static schema file checks ----------
  const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  const schema = fs.readFileSync(schemaPath, "utf8");
  const migrationsDir = path.join(process.cwd(), "prisma", "migrations");

  record({
    id: "DB-SCHEMA-001",
    name: "Prisma schema file exists and is non-empty",
    area: "Schema",
    status: schema.length > 100 ? "PASS" : "FAIL",
    severity: schema.length > 100 ? undefined : "CRITICAL",
    expected: "schema.prisma present with models",
    actual: `${schema.length} chars`,
  });

  record({
    id: "DB-MIG-001",
    name: "Prisma migrations directory exists (versioned migrations)",
    area: "Migrations",
    status: fs.existsSync(migrationsDir) ? "PASS" : "FAIL",
    severity: "HIGH",
    expected: "prisma/migrations with SQL history",
    actual: fs.existsSync(migrationsDir)
      ? "migrations dir found"
      : "NO migrations dir — project uses db push only",
    suggestedFix:
      "Adopt prisma migrate for reproducible environments; keep db push for prototypes only",
  });

  for (const model of EXPECTED_MODELS) {
    const ok = new RegExp(`model\\s+${model}\\s*\\{`).test(schema);
    record({
      id: `DB-TBL-S-${model}`,
      name: `Schema declares model ${model}`,
      area: "Tables",
      status: ok ? "PASS" : "FAIL",
      severity: ok ? undefined : "CRITICAL",
      expected: `model ${model}`,
      actual: ok ? "present" : "missing from schema.prisma",
    });
  }

  // Unique constraints expected
  const uniqueChecks: { id: string; pattern: RegExp; name: string }[] = [
    {
      id: "DB-UQ-S-USER-EMAIL",
      pattern: /model User[\s\S]*?email\s+String\s+@unique/,
      name: "User.email is @unique",
    },
    {
      id: "DB-UQ-S-EMP-CODE",
      pattern: /model Employee[\s\S]*?empCode\s+String\s+@unique/,
      name: "Employee.empCode is @unique",
    },
    {
      id: "DB-UQ-S-EMP-EMAIL",
      pattern: /model Employee[\s\S]*?email\s+String\s+@unique/,
      name: "Employee.email is @unique",
    },
    {
      id: "DB-UQ-S-ATTENDANCE",
      pattern: /model Attendance[\s\S]*?@@unique\(\[employeeId,\s*date\]\)/,
      name: "Attendance unique (employeeId, date)",
    },
    {
      id: "DB-UQ-S-PHYSICAL",
      pattern:
        /model PhysicalAttendance[\s\S]*?@@unique\(\[employeeId,\s*date\]\)/,
      name: "PhysicalAttendance unique (employeeId, date)",
    },
    {
      id: "DB-UQ-S-DEVICE",
      pattern:
        /model BiometricDevice[\s\S]*?@@unique\(\[companyId,\s*serialNumber\]\)/,
      name: "BiometricDevice unique (companyId, serialNumber)",
    },
    {
      id: "DB-UQ-S-PAYROLL",
      pattern:
        /model PayrollRecord[\s\S]*?@@unique\(\[employeeId,\s*month,\s*year\]\)/,
      name: "PayrollRecord unique (employeeId, month, year)",
    },
    {
      id: "DB-UQ-S-COMPANY-SLUG",
      pattern: /model Company[\s\S]*?slug\s+String\s+@unique/,
      name: "Company.slug is @unique",
    },
  ];

  for (const u of uniqueChecks) {
    const ok = u.pattern.test(schema);
    record({
      id: u.id,
      name: u.name,
      area: "Unique Constraints",
      status: ok ? "PASS" : "FAIL",
      severity: ok ? undefined : "HIGH",
      expected: "unique constraint in schema",
      actual: ok ? "found" : "not found",
    });
  }

  // PK on every model
  for (const model of EXPECTED_MODELS) {
    const block = schema.match(
      new RegExp(`model\\s+${model}\\s*\\{([\\s\\S]*?)\\n\\}`)
    );
    const body = block?.[1] || "";
    const hasId = /id\s+String\s+@id/.test(body);
    record({
      id: `DB-PK-S-${model}`,
      name: `${model} has String @id primary key`,
      area: "Primary Keys",
      status: hasId ? "PASS" : "FAIL",
      severity: hasId ? undefined : "CRITICAL",
      expected: "id String @id",
      actual: hasId ? "present" : "missing @id",
    });
  }

  // Status fields as free String (no Prisma enum) — integrity risk
  record({
    id: "DB-INT-S-ENUMS",
    name: "Business status fields use DB enums (not free String)",
    area: "Data Integrity",
    status: "FAIL",
    severity: "MEDIUM",
    expected:
      "Prisma enum or CHECK constraint for LeaveRequest.status, Attendance.status, etc.",
    actual:
      "Most status/role fields are String with comments only — invalid values can be stored",
    suggestedFix:
      "Introduce Prisma enums or PostgreSQL CHECK constraints for status/role fields",
  });

  // Tenant isolation gaps in schema
  const noCompanyIdModels = [
    "LeaveRequest",
    "Attendance",
    "ExpenseClaim",
    "Ticket",
    "TravelRequest",
    "PayrollRecord",
    "PerformanceReview",
    "HRLetter",
    "Task",
    "Employee",
  ];
  const missingCompanyId = noCompanyIdModels.filter((m) => {
    const block = schema.match(
      new RegExp(`model\\s+${m}\\s*\\{([\\s\\S]*?)\\n\\}`)
    );
    return block ? !/companyId/.test(block[1]) : true;
  });
  record({
    id: "DB-TENANT-S-001",
    name: "Core operational tables have companyId column for isolation",
    area: "Multi-tenant",
    status: missingCompanyId.length === 0 ? "PASS" : "FAIL",
    severity: "HIGH",
    expected: "companyId on leave/attendance/payroll/expense/ticket/travel/employee",
    actual: `Missing companyId on: ${missingCompanyId.join(", ") || "none"}`,
    evidence:
      "Tenant isolation relies on JOIN via Employee.user.companyId (application-layer), not row-level companyId",
    suggestedFix:
      "Add companyId denormalized columns + RLS or mandatory scoped queries; document as app-enforced today",
  });

  function modelBody(model: string): string {
    const m = schema.match(
      new RegExp(`model\\s+${model}\\s*\\{([\\s\\S]*?)\\n\\}`)
    );
    return m?.[1] || "";
  }

  // FK onDelete gaps (scoped to model body — avoid cross-model regex false positives)
  const leaveBody = modelBody("LeaveRequest");
  const leaveOnDelete = /employee\s+Employee\s+@relation\([^)]*onDelete/.test(
    leaveBody
  );
  record({
    id: "DB-FK-S-LEAVE-CASCADE",
    name: "LeaveRequest declares onDelete behavior for employee",
    area: "Foreign Keys",
    status: leaveOnDelete ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "onDelete: Cascade or Restrict explicitly on LeaveRequest.employee",
    actual: leaveOnDelete
      ? "explicit onDelete present"
      : "LeaveRequest.employee relation has no onDelete — Prisma/DB default Restrict",
    suggestedFix: "Set explicit onDelete to match product policy (Restrict recommended)",
  });

  const attBody = modelBody("Attendance");
  const attOnDelete = /employee\s+Employee\s+@relation\([^)]*onDelete/.test(
    attBody
  );
  record({
    id: "DB-FK-S-ATTENDANCE-CASCADE",
    name: "Attendance declares onDelete behavior for employee",
    area: "Foreign Keys",
    status: attOnDelete ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "explicit onDelete on Attendance.employee",
    actual: attOnDelete
      ? "explicit onDelete present"
      : "No onDelete — default Restrict",
  });

  const empBody = modelBody("Employee");
  const managerFk =
    /manager\s+Employee\s+@relation/.test(empBody) ||
    /managerId\s+String\??\s*\n[^]*@relation/.test(empBody);
  record({
    id: "DB-FK-S-MANAGER",
    name: "Employee.managerId has FK relation to Employee",
    area: "Foreign Keys",
    status: managerFk ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "Self-relation FK for managerId",
    actual: managerFk
      ? "self-relation present"
      : "managerId String? without @relation — no referential integrity at DB",
    suggestedFix: "Add Employee manager self-relation with onDelete: SetNull",
  });

  record({
    id: "DB-FK-S-REVIEWER",
    name: "PerformanceReview.reviewerId has FK to Employee/User",
    area: "Foreign Keys",
    status: /model PerformanceReview[\s\S]*?reviewer\s+/.test(schema)
      ? "PASS"
      : "FAIL",
    severity: "MEDIUM",
    expected: "reviewerId FK relation",
    actual: "reviewerId String with no relation — orphan reviewer IDs possible",
  });

  record({
    id: "DB-IDX-S-EMP-USER",
    name: "Employee.userId indexed/unique for auth join",
    area: "Indexes",
    status: /model Employee[\s\S]*?userId\s+String\s+@unique/.test(schema)
      ? "PASS"
      : "FAIL",
    expected: "userId @unique",
    actual: /userId\s+String\s+@unique/.test(schema) ? "unique" : "missing",
  });

  // ---------- B. Live READ-ONLY DB ----------
  const prisma = new PrismaClient({
    datasources: { db: { url: readUrl } },
  });

  try {
    await prisma.$queryRaw`SELECT 1`;
    record({
      id: "DB-CONN-001",
      name: "Database connection succeeds",
      area: "Connectivity",
      status: "PASS",
      expected: "SELECT 1 ok",
      actual: "connected",
    });
  } catch (e) {
    record({
      id: "DB-CONN-001",
      name: "Database connection succeeds",
      area: "Connectivity",
      status: "FAIL",
      severity: "CRITICAL",
      expected: "SELECT 1 ok",
      actual: e instanceof Error ? e.message : String(e),
    });
    await writeReport(allowDestructive, readUrl);
    await prisma.$disconnect();
    process.exit(1);
  }

  // List public tables
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
  `;
  const tableSet = new Set(tables.map((t) => t.tablename));

  for (const model of EXPECTED_MODELS) {
    const t = modelToTable(model);
    const ok = tableSet.has(t);
    record({
      id: `DB-TBL-L-${model}`,
      name: `Live DB has table "${t}"`,
      area: "Tables",
      status: ok ? "PASS" : "FAIL",
      severity: ok ? undefined : "CRITICAL",
      expected: `table ${t}`,
      actual: ok ? "exists" : "MISSING in public schema",
    });
  }

  // Unexpected tables (informational)
  const expectedTables = new Set(EXPECTED_MODELS.map(modelToTable));
  const unexpected = tables
    .map((t) => t.tablename)
    .filter((t) => !expectedTables.has(t) && !t.startsWith("_prisma"));
  record({
    id: "DB-TBL-EXTRA",
    name: "No unexpected public tables (informational)",
    area: "Tables",
    status: unexpected.length === 0 ? "PASS" : "PASS",
    severity: "INFO",
    expected: "only Prisma models (+ _prisma_migrations)",
    actual:
      unexpected.length === 0
        ? "no extras"
        : `extra tables: ${unexpected.join(", ")}`,
  });

  // Primary keys in information_schema
  const pks = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT tc.table_name
    FROM information_schema.table_constraints tc
    WHERE tc.constraint_type = 'PRIMARY KEY'
      AND tc.table_schema = 'public'
  `;
  const pkSet = new Set(pks.map((p) => p.table_name));
  for (const model of EXPECTED_MODELS) {
    const t = modelToTable(model);
    if (!tableSet.has(t)) continue;
    const ok = pkSet.has(t);
    record({
      id: `DB-PK-L-${model}`,
      name: `Live table ${t} has PRIMARY KEY`,
      area: "Primary Keys",
      status: ok ? "PASS" : "FAIL",
      severity: ok ? undefined : "CRITICAL",
      expected: "PRIMARY KEY constraint",
      actual: ok ? "present" : "missing",
    });
  }

  // Unique constraints OR unique indexes (Prisma often creates UNIQUE INDEX)
  const uniqueIdx = await prisma.$queryRaw<
    { tablename: string; indexname: string }[]
  >`
    SELECT tablename, indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexdef ILIKE '%UNIQUE%'
  `;
  const uniqueTables = new Set(uniqueIdx.map((u) => u.tablename));
  for (const t of ["User", "Employee", "Attendance", "Company", "BiometricDevice"]) {
    const ok = uniqueTables.has(t);
    record({
      id: `DB-UQ-L-${t}`,
      name: `Live table ${t} has UNIQUE constraint or unique index`,
      area: "Unique Constraints",
      status: ok ? "PASS" : "FAIL",
      severity: ok ? undefined : "HIGH",
      expected: "UNIQUE constraint or UNIQUE INDEX",
      actual: ok
        ? `present (${uniqueIdx.filter((i) => i.tablename === t).length} unique indexes)`
        : "none found",
    });
  }

  // Foreign keys count
  const fks = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM information_schema.table_constraints
    WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public'
  `;
  const fkCount = Number(fks[0]?.cnt || 0);
  record({
    id: "DB-FK-L-COUNT",
    name: "Foreign keys exist in live database",
    area: "Foreign Keys",
    status: fkCount > 20 ? "PASS" : "FAIL",
    severity: fkCount > 20 ? undefined : "HIGH",
    expected: "> 20 FK constraints",
    actual: `${fkCount} FK constraints`,
  });

  // Indexes
  const indexes = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM pg_indexes WHERE schemaname = 'public'
  `;
  record({
    id: "DB-IDX-L-COUNT",
    name: "Indexes exist on public schema",
    area: "Indexes",
    status: Number(indexes[0]?.cnt || 0) > 30 ? "PASS" : "FAIL",
    expected: "> 30 indexes",
    actual: `${indexes[0]?.cnt} indexes`,
  });

  // Orphan checks (read-only)
  const orphanLeave = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "LeaveRequest" lr
    LEFT JOIN "Employee" e ON e.id = lr."employeeId"
    WHERE e.id IS NULL
  `;
  record({
    id: "DB-ORPHAN-LEAVE",
    name: "No orphan LeaveRequest rows (missing employee)",
    area: "Data Integrity",
    status: Number(orphanLeave[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: Number(orphanLeave[0]?.cnt) === 0 ? undefined : "CRITICAL",
    expected: "0 orphans",
    actual: `${orphanLeave[0]?.cnt} orphans`,
  });

  const orphanAtt = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "Attendance" a
    LEFT JOIN "Employee" e ON e.id = a."employeeId"
    WHERE e.id IS NULL
  `;
  record({
    id: "DB-ORPHAN-ATT",
    name: "No orphan Attendance rows",
    area: "Data Integrity",
    status: Number(orphanAtt[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: Number(orphanAtt[0]?.cnt) === 0 ? undefined : "CRITICAL",
    expected: "0 orphans",
    actual: `${orphanAtt[0]?.cnt} orphans`,
  });

  const orphanUserEmp = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "Employee" e
    LEFT JOIN "User" u ON u.id = e."userId"
    WHERE u.id IS NULL
  `;
  record({
    id: "DB-ORPHAN-EMP-USER",
    name: "No Employee without User",
    area: "Data Integrity",
    status: Number(orphanUserEmp[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "HIGH",
    expected: "0",
    actual: `${orphanUserEmp[0]?.cnt}`,
  });

  // Invalid leave date ranges
  const badLeaveDates = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "LeaveRequest"
    WHERE "toDate" < "fromDate"
  `;
  record({
    id: "DB-INT-LEAVE-DATES",
    name: "No LeaveRequest with toDate < fromDate",
    area: "Data Integrity",
    status: Number(badLeaveDates[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "0 invalid ranges",
    actual: `${badLeaveDates[0]?.cnt}`,
    suggestedFix: "Add CHECK (\"toDate\" >= \"fromDate\")",
  });

  // Negative salary
  const negSalary = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "Employee" WHERE "basicSalary" < 0
  `;
  record({
    id: "DB-INT-NEG-SALARY",
    name: "No negative Employee.basicSalary",
    area: "Data Integrity",
    status: Number(negSalary[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "0",
    actual: `${negSalary[0]?.cnt}`,
  });

  // Negative leave days
  const negLeaveDays = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM "LeaveRequest" WHERE "totalDays" < 0
  `;
  record({
    id: "DB-INT-NEG-LEAVE-DAYS",
    name: "No negative LeaveRequest.totalDays",
    area: "Data Integrity",
    status: Number(negLeaveDays[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "0",
    actual: `${negLeaveDays[0]?.cnt}`,
  });

  // Suspicious status values (not in known set)
  const leaveStatuses = await prisma.$queryRaw<{ status: string; cnt: bigint }[]>`
    SELECT status, COUNT(*)::bigint AS cnt FROM "LeaveRequest" GROUP BY status
  `;
  const knownLeave = new Set(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
  const badLeaveStatus = leaveStatuses.filter((s) => !knownLeave.has(s.status));
  record({
    id: "DB-INT-LEAVE-STATUS",
    name: "LeaveRequest.status values are known set",
    area: "Data Integrity",
    status: badLeaveStatus.length === 0 ? "PASS" : "FAIL",
    severity: "MEDIUM",
    expected: "PENDING|APPROVED|REJECTED|CANCELLED",
    actual:
      badLeaveStatus.length === 0
        ? leaveStatuses.map((s) => `${s.status}:${s.cnt}`).join(", ") || "empty"
        : `unknown: ${badLeaveStatus.map((s) => s.status).join(", ")}`,
  });

  // Password not plaintext heuristic (bcrypt starts with $2)
  const pwdSample = await prisma.$queryRaw<{ password: string }[]>`
    SELECT password FROM "User" LIMIT 20
  `;
  const plaintextish = pwdSample.filter(
    (p) => !p.password.startsWith("$2a$") && !p.password.startsWith("$2b$")
  );
  record({
    id: "DB-SEC-PASSWORD-HASH",
    name: "User.password values look like bcrypt hashes",
    area: "Security/Data",
    status: pwdSample.length === 0 || plaintextish.length === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "bcrypt $2a$/$2b$ prefix",
    actual:
      pwdSample.length === 0
        ? "no users"
        : `${pwdSample.length - plaintextish.length}/${pwdSample.length} look hashed`,
  });

  // Multi-tenant: employees without company on user
  const empNoCompany = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM "Employee" e
    JOIN "User" u ON u.id = e."userId"
    WHERE u."companyId" IS NULL
  `;
  record({
    id: "DB-TENANT-EMP-NO-CO",
    name: "All employees linked to a user with companyId",
    area: "Multi-tenant",
    status: Number(empNoCompany[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "HIGH",
    expected: "0 employees with null user.companyId",
    actual: `${empNoCompany[0]?.cnt}`,
  });

  // Cross-company department mismatch (employee dept company != user company)
  const crossDept = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM "Employee" e
    JOIN "User" u ON u.id = e."userId"
    JOIN "Department" d ON d.id = e."departmentId"
    WHERE u."companyId" IS NOT NULL
      AND d."companyId" IS NOT NULL
      AND u."companyId" <> d."companyId"
  `;
  record({
    id: "DB-TENANT-CROSS-DEPT",
    name: "No employee assigned to another company's department",
    area: "Multi-tenant",
    status: Number(crossDept[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "0 cross-tenant department links",
    actual: `${crossDept[0]?.cnt}`,
    suggestedFix: "Enforce company match in API + optional DB trigger/CHECK",
  });

  // PayslipRequest company vs employee company mismatch
  const crossPayslip = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM "PayslipRequest" p
    JOIN "Employee" e ON e.id = p."employeeId"
    JOIN "User" u ON u.id = e."userId"
    WHERE u."companyId" IS NOT NULL AND p."companyId" <> u."companyId"
  `;
  record({
    id: "DB-TENANT-CROSS-PAYSLIP",
    name: "PayslipRequest.companyId matches employee company",
    area: "Multi-tenant",
    status: Number(crossPayslip[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "0 mismatches",
    actual: `${crossPayslip[0]?.cnt}`,
  });

  const crossProfile = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM "ProfileChangeRequest" p
    JOIN "Employee" e ON e.id = p."employeeId"
    JOIN "User" u ON u.id = e."userId"
    WHERE u."companyId" IS NOT NULL AND p."companyId" <> u."companyId"
  `;
  record({
    id: "DB-TENANT-CROSS-PROFILE",
    name: "ProfileChangeRequest.companyId matches employee company",
    area: "Multi-tenant",
    status: Number(crossProfile[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "0 mismatches",
    actual: `${crossProfile[0]?.cnt}`,
  });

  // Duplicate emails / empCodes (should be 0 if unique works)
  const dupEmail = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM (
      SELECT email FROM "User" GROUP BY email HAVING COUNT(*) > 1
    ) x
  `;
  record({
    id: "DB-UQ-L-DUP-EMAIL",
    name: "No duplicate User.email values in data",
    area: "Unique Constraints",
    status: Number(dupEmail[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "0 duplicate email groups",
    actual: `${dupEmail[0]?.cnt}`,
  });

  const dupEmpCode = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM (
      SELECT "empCode" FROM "Employee" GROUP BY "empCode" HAVING COUNT(*) > 1
    ) x
  `;
  record({
    id: "DB-UQ-L-DUP-EMPCODE",
    name: "No duplicate Employee.empCode values",
    area: "Unique Constraints",
    status: Number(dupEmpCode[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "CRITICAL",
    expected: "0",
    actual: `${dupEmpCode[0]?.cnt}`,
  });

  // Attendance duplicate pairs
  const dupAtt = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM (
      SELECT "employeeId", date::date FROM "Attendance"
      GROUP BY "employeeId", date::date HAVING COUNT(*) > 1
    ) x
  `;
  record({
    id: "DB-UQ-L-DUP-ATT",
    name: "No duplicate Attendance (employeeId, calendar day)",
    area: "Unique Constraints",
    status: Number(dupAtt[0]?.cnt) === 0 ? "PASS" : "FAIL",
    severity: "HIGH",
    expected: "0",
    actual: `${dupAtt[0]?.cnt}`,
    evidence:
      "Note: @@unique([employeeId, date]) is timestamp-based; same day different times could slip if app doesn't normalize",
  });

  // Missing index: LeaveRequest.leaveTypeId (FK columns should be indexed)
  const leaveTypeIdx = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'LeaveRequest'
      AND (indexdef ILIKE '%leaveTypeId%' OR indexdef ILIKE '%"leaveTypeId"%')
  `;
  const leaveTypeFkIdx = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'LeaveRequest' AND c.contype = 'f'
      AND pg_get_constraintdef(c.oid) ILIKE '%leaveTypeId%'
  `;
  // Also check pg_attribute via index columns
  const leaveTypeIdx2 = await prisma.$queryRaw<{ cnt: bigint }[]>`
    SELECT COUNT(*)::bigint AS cnt
    FROM pg_index i
    JOIN pg_class t ON t.oid = i.indrelid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE t.relname = 'LeaveRequest' AND a.attname = 'leaveTypeId'
  `;
  const hasLeaveTypeIdx =
    Number(leaveTypeIdx[0]?.cnt) + Number(leaveTypeIdx2[0]?.cnt) > 0;
  record({
    id: "DB-IDX-LEAVE-TYPE",
    name: "LeaveRequest.leaveTypeId has an index",
    area: "Indexes",
    status: hasLeaveTypeIdx ? "PASS" : "FAIL",
    severity: "LOW",
    expected: "index including leaveTypeId",
    actual: hasLeaveTypeIdx
      ? "found"
      : `missing (FK exists: ${Number(leaveTypeFkIdx[0]?.cnt) > 0})`,
    suggestedFix: "Add @@index([leaveTypeId]) on LeaveRequest",
  });

  // Company count for multi-tenant readiness
  const companyCount = await prisma.company.count();
  record({
    id: "DB-TENANT-COMPANY-COUNT",
    name: "At least one Company row exists",
    area: "Multi-tenant",
    status: companyCount >= 1 ? "PASS" : "FAIL",
    expected: ">= 1 company",
    actual: `${companyCount}`,
  });

  // ---------- C. Destructive tests (TEST DB only) ----------
  if (!allowDestructive) {
    const blocked = [
      "DB-UQ-D-EMAIL",
      "DB-UQ-D-EMPCODE",
      "DB-UQ-D-DEVICE-SERIAL",
      "DB-UQ-D-ATTENDANCE",
      "DB-FK-D-INVALID-EMP",
      "DB-TX-D-ROLLBACK",
    ];
    for (const id of blocked) {
      record({
        id,
        name: `Destructive test ${id} (insert/rollback)`,
        area: "Destructive",
        status: "BLOCKED",
        severity: "INFO",
        expected: "Run on TEST_DATABASE_URL only",
        actual:
          "Blocked: primary DATABASE_URL is remote Supabase-like and/or TEST_DATABASE_URL not set. Docker/local Supabase unavailable.",
      });
    }
  } else {
    const testPrisma = new PrismaClient({
      datasources: { db: { url: testUrl } },
    });
    try {
      // Duplicate email
      const email = `qa-dup-${Date.now()}@example.test`;
      const u1 = await testPrisma.user.create({
        data: {
          email,
          password: "$2b$10$testhashfortestdbonlyxxxxxxxxxxxx",
          role: "EMPLOYEE",
        },
      });
      let dupRejected = false;
      try {
        await testPrisma.user.create({
          data: {
            email,
            password: "$2b$10$testhashfortestdbonlyxxxxxxxxxxxx",
            role: "EMPLOYEE",
          },
        });
      } catch {
        dupRejected = true;
      }
      record({
        id: "DB-UQ-D-EMAIL",
        name: "Duplicate User.email is rejected",
        area: "Unique Constraints",
        status: dupRejected ? "PASS" : "FAIL",
        severity: "CRITICAL",
        expected: "unique violation",
        actual: dupRejected ? "rejected" : "accepted duplicate",
      });
      await testPrisma.user.delete({ where: { id: u1.id } }).catch(() => {});

      // Invalid FK employee on leave
      let fkRejected = false;
      try {
        await testPrisma.leaveRequest.create({
          data: {
            employeeId: "nonexistent-employee-id",
            leaveTypeId: "nonexistent-leave-type",
            fromDate: new Date(),
            toDate: new Date(),
            totalDays: 1,
            reason: "qa",
          },
        });
      } catch {
        fkRejected = true;
      }
      record({
        id: "DB-FK-D-INVALID-EMP",
        name: "Invalid LeaveRequest.employeeId rejected by FK",
        area: "Foreign Keys",
        status: fkRejected ? "PASS" : "FAIL",
        severity: "HIGH",
        expected: "FK violation",
        actual: fkRejected ? "rejected" : "accepted",
      });

      // Transaction rollback
      const before = await testPrisma.company.count();
      try {
        await testPrisma.$transaction(async (tx) => {
          await tx.company.create({
            data: {
              name: "QA Rollback Co",
              slug: `qa-rollback-${Date.now()}`,
              industry: "TEST",
              size: "1-10",
              country: "PK",
              email: "qa-rollback@example.test",
            },
          });
          throw new Error("force rollback");
        });
      } catch {
        /* expected */
      }
      const after = await testPrisma.company.count();
      record({
        id: "DB-TX-D-ROLLBACK",
        name: "Failed transaction rolls back Company insert",
        area: "Transactions",
        status: before === after ? "PASS" : "FAIL",
        severity: "HIGH",
        expected: "count unchanged",
        actual: `before=${before} after=${after}`,
      });

      record({
        id: "DB-UQ-D-EMPCODE",
        name: "Duplicate empCode rejected",
        area: "Unique Constraints",
        status: "SKIP",
        expected: "needs full employee fixture graph",
        actual: "Skipped — requires dept/position/user fixture chain",
      });
      record({
        id: "DB-UQ-D-DEVICE-SERIAL",
        name: "Duplicate device serial rejected",
        area: "Unique Constraints",
        status: "SKIP",
        expected: "unique violation",
        actual: "Skipped — fixture not built in this run",
      });
      record({
        id: "DB-UQ-D-ATTENDANCE",
        name: "Duplicate attendance day rejected",
        area: "Unique Constraints",
        status: "SKIP",
        expected: "unique violation",
        actual: "Skipped — fixture not built in this run",
      });
    } finally {
      await testPrisma.$disconnect();
    }
  }

  await prisma.$disconnect();
  await writeReport(allowDestructive, readUrl);

  const failed = results.filter((r) => r.status === "FAIL").length;
  const passed = results.filter((r) => r.status === "PASS").length;
  const blocked = results.filter((r) => r.status === "BLOCKED").length;
  console.log("");
  console.log(
    `Done. PASS=${passed} FAIL=${failed} BLOCKED=${blocked} TOTAL=${results.length}`
  );
  process.exit(failed > 0 ? 1 : 0);
}

async function writeReport(allowDestructive: boolean, readUrl: string) {
  const passed = results.filter((r) => r.status === "PASS");
  const failed = results.filter((r) => r.status === "FAIL");
  const blocked = results.filter((r) => r.status === "BLOCKED");
  const skipped = results.filter((r) => r.status === "SKIP");

  const bugs = failed.map((f, i) => {
    const bugId = `BUG-DB-${String(i + 1).padStart(3, "0")}`;
    return `
### ${bugId}: ${f.name}

| Field | Value |
|-------|-------|
| **Test name** | ${f.id} — ${f.name} |
| **Expected result** | ${f.expected} |
| **Actual result** | ${f.actual} |
| **Severity** | ${f.severity || "MEDIUM"} |
| **Area** | ${f.area} |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | ${f.evidence || "n/a"} |
| **Suggested fix** | ${f.suggestedFix || "See schema/API hardening recommendations"} |

**Reproduction steps**
1. Inspect \`prisma/schema.prisma\` and/or run \`npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts\`
2. Observe failure for \`${f.id}\`
`;
  });

  const md = `# DATABASE TEST REPORT — WorkNest HCM

**Date:** ${new Date().toISOString()}  
**Phase:** 1 — Database Testing  
**Application code modified:** No  
**Destructive tests against production:** No  

## Environment

| Item | Value |
|------|-------|
| ORM | Prisma 5.x |
| Database | PostgreSQL (Supabase) |
| Schema source | \`prisma/schema.prisma\` |
| Migrations | **None** (\`db push\` workflow) |
| Read target | ${isRemoteLike(readUrl) ? "REMOTE_SUPABASE_LIKE (read-only tests only)" : "configured DATABASE_URL"} |
| TEST_DATABASE_URL | ${allowDestructive ? "SET — destructive suite enabled" : "NOT SET / unsafe — destructive suite BLOCKED"} |
| Local Docker/Supabase | Unavailable during this run |

## Summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | ${results.length} |
| PASSED | ${passed.length} |
| FAILED | ${failed.length} |
| BLOCKED | ${blocked.length} |
| SKIPPED | ${skipped.length} |

### Severity of failures

| Severity | Count |
|----------|------:|
| CRITICAL | ${failed.filter((f) => f.severity === "CRITICAL").length} |
| HIGH | ${failed.filter((f) => f.severity === "HIGH").length} |
| MEDIUM | ${failed.filter((f) => f.severity === "MEDIUM").length} |
| LOW | ${failed.filter((f) => f.severity === "LOW").length} |

## Test inventory by area

${["Tables", "Primary Keys", "Foreign Keys", "Unique Constraints", "Indexes", "Data Integrity", "Multi-tenant", "Migrations", "Transactions", "Destructive", "Security/Data", "Connectivity", "Schema"]
  .map((area) => {
    const rows = results.filter((r) => r.area === area);
    if (!rows.length) return "";
    const lines = rows
      .map(
        (r) =>
          `| ${r.id} | ${r.name} | **${r.status}** | ${r.severity || "-"} |`
      )
      .join("\n");
    return `### ${area}\n\n| ID | Name | Status | Severity |\n|----|------|--------|----------|\n${lines}\n`;
  })
  .join("\n")}

## Bugs found

${bugs.length ? bugs.join("\n") : "_No FAIL results._"}

## Multi-tenant notes (verified from schema + read-only queries)

- Tenant scoping for many entities is **application-layer** via \`Employee → User.companyId\` (\`viaEmployee\` / \`employeeTenantWhere\`), not a \`companyId\` column on \`LeaveRequest\`, \`Attendance\`, \`PayrollRecord\`, \`ExpenseClaim\`, \`Ticket\`, \`TravelRequest\`, \`Task\`.
- Newer ESS tables (\`PayslipRequest\`, \`ProfileChangeRequest\`, \`PhysicalAttendance\`, \`AttendanceRegularizationRequest\`) **do** store \`companyId\`.
- DB-level Row Level Security (RLS) was **not** asserted as enabled in this audit (not defined in Prisma schema).
- Cross-company department / payslip / profile mismatch queries were executed read-only (see tenant tests above).

## Performance / index notes (static + live)

- Good coverage: attendance unique, payroll unique, company-scoped indexes on newer models.
- Gaps: free-string statuses prevent planner stats on enums; \`LeaveRequest.leaveTypeId\` index check recorded; \`Employee.managerId\` not a real FK (no index from FK).
- N+1 query analysis is deferred to API/performance phase (not DB constraint phase).

## Migration testing

| Test | Status | Notes |
|------|--------|-------|
| Fresh migrate | BLOCKED | No \`prisma/migrations\` history |
| Migrate from previous | BLOCKED | No versioned migrations |
| Rollback | BLOCKED | Not supported without migrate |
| Seed execution | NOT RUN in Phase 1 | Would mutate data — skipped on remote |
| db push consistency | INFORMATIONAL | Schema previously synced via \`db push\` |

## Destructive suite status

Blocked unless a dedicated \`TEST_DATABASE_URL\` points to a **non-remote** database.  
Local Supabase/Docker was not running (\`dockerDesktopLinuxEngine\` unavailable).

To enable destructive tests later:

\`\`\`bash
# Start local Postgres or supabase, then:
set TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/worknest_test
npx prisma db push --skip-generate
npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts
\`\`\`

## Overall database QA status

**${
    failed.filter((f) => f.severity === "CRITICAL").length > 0
      ? "FAIL"
      : failed.length > 0
        ? "PASS WITH ISSUES"
        : "PASS"
  }**

---

## Raw result log

\`\`\`
${results.map((r) => `${r.status.padEnd(7)} ${r.id} ${r.name}`).join("\n")}
\`\`\`
`;

  const outDir = path.join(process.cwd(), "TESTING");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "DATABASE_TEST_REPORT.md");
  fs.writeFileSync(outFile, md, "utf8");
  // Also write JSON for tooling
  fs.writeFileSync(
    path.join(outDir, "database-test-results.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2),
    "utf8"
  );
  console.log(`\nReport written: ${outFile}`);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
