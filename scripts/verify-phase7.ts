/**
 * Phase 7 — Zod schema + error-shape unit checks.
 * Run: npx ts-node --project tsconfig.seed.json scripts/verify-phase7.ts
 */
import {
  attendanceCreateSchema,
  careersJobsQuerySchema,
  expenseCreateSchema,
  exportQuerySchema,
  leaveCreateSchema,
  loginSchema,
  payrollRunSchema,
  taskCreateSchema,
  uploadTypeSchema,
  zodFieldErrors,
  zodErrorMessage,
} from "../src/lib/validators";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function main() {
  // Reject bad leave
  const badLeave = leaveCreateSchema.safeParse({
    employeeId: "",
    leaveTypeId: "x",
    fromDate: "2026-01-10",
    toDate: "2026-01-01",
    reason: "x",
  });
  assert(!badLeave.success, "leave rejects empty employee / bad range");
  if (!badLeave.success) {
    const fields = zodFieldErrors(badLeave.error);
    assert(Object.keys(fields).length > 0, "field errors present");
  }

  // Accept good leave
  const goodLeave = leaveCreateSchema.safeParse({
    employeeId: "emp1",
    leaveTypeId: "lt1",
    fromDate: "2026-01-01",
    toDate: "2026-01-03",
    reason: "Family",
  });
  assert(goodLeave.success, "leave accepts valid");

  // Expense amount
  const badAmt = expenseCreateSchema.safeParse({
    employeeId: "e",
    title: "Taxi",
    amount: 0,
  });
  assert(!badAmt.success, "expense rejects 0 amount");

  const goodAmt = expenseCreateSchema.safeParse({
    employeeId: "e",
    title: "Taxi",
    amount: "1500",
  });
  assert(goodAmt.success && goodAmt.data.amount === 1500, "expense coerces amount");

  // Payroll
  assert(
    !payrollRunSchema.safeParse({ month: 13, year: 2026 }).success,
    "payroll rejects month 13"
  );
  assert(
    payrollRunSchema.safeParse({ month: 8, year: 2026, allowances: 0 }).success,
    "payroll ok"
  );

  // Login email normalize
  const login = loginSchema.safeParse({
    email: "  Admin@HCM.com ",
    password: "x",
  });
  assert(login.success && login.data.email === "admin@hcm.com", "login lowercases email");

  // Query schemas
  assert(
    !careersJobsQuerySchema.safeParse({}).success,
    "careers requires company"
  );
  assert(
    careersJobsQuerySchema.safeParse({ company: "worknest-demo" }).success,
    "careers ok"
  );
  assert(exportQuerySchema.safeParse({ module: "payroll" }).success, "export ok");
  assert(!exportQuerySchema.safeParse({}).success, "export needs module");

  // Upload types (canonical + client aliases)
  assert(uploadTypeSchema.safeParse("documents").success, "upload documents");
  assert(uploadTypeSchema.safeParse("avatar").success, "upload avatar alias");
  assert(uploadTypeSchema.safeParse("cnic_front").success, "upload cnic_front alias");
  assert(!uploadTypeSchema.safeParse("exe").success, "upload rejects exe");

  // Attendance + tasks
  assert(
    attendanceCreateSchema.safeParse({
      employeeId: "e1",
      date: "2026-08-07",
    }).success,
    "attendance ok"
  );
  assert(
    !taskCreateSchema.safeParse({ title: "", assigneeId: "a" }).success,
    "task needs title"
  );

  // Error message helper
  if (!badLeave.success) {
    assert(!!zodErrorMessage(badLeave.error), "zodErrorMessage");
  }

  console.log("=== Phase 7 verification ===");
  console.log("OK leave / expense / payroll schemas");
  console.log("OK login email normalize");
  console.log("OK query + upload schemas");
  console.log("OK field-level error helpers");
  console.log("\nALL PASSED");
}

main();
