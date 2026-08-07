/**
 * Phase 6 Must — RBAC matrix unit checks (no HTTP session needed).
 * Run: npx ts-node --project tsconfig.seed.json scripts/verify-phase6.ts
 */
import {
  canAccessPath,
  EXPORT_MODULE_ROLES,
  HR_ROLES,
  PAYROLL_ROLES,
  pageRolesForPath,
} from "../src/lib/rbac";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function main() {
  assert(canAccessPath("EMPLOYEE", "/dashboard"), "employee dashboard");
  assert(!canAccessPath("EMPLOYEE", "/dashboard/payroll"), "employee no payroll");
  assert(!canAccessPath("EMPLOYEE", "/dashboard/settings"), "employee no settings");
  assert(canAccessPath("FINANCE", "/dashboard/payroll"), "finance payroll");
  assert(!canAccessPath("FINANCE", "/dashboard/settings"), "finance no settings");
  assert(canAccessPath("RECRUITER", "/dashboard/recruitment"), "recruiter jobs");
  assert(!canAccessPath("RECRUITER", "/dashboard/separation"), "recruiter no exit");
  assert(canAccessPath("HR_MANAGER", "/dashboard/settings"), "hr settings");
  assert(canAccessPath("DEPT_HEAD", "/dashboard/reports"), "dept head reports");

  assert(
    (pageRolesForPath("/dashboard/payroll/run") || []).includes("FINANCE"),
    "page guard payroll"
  );
  assert(
    !(pageRolesForPath("/dashboard/settings/holidays") || []).includes("EMPLOYEE"),
    "page guard settings"
  );

  assert(
    (EXPORT_MODULE_ROLES.payroll as readonly string[]).includes("FINANCE"),
    "export payroll roles"
  );
  assert(
    !(EXPORT_MODULE_ROLES.payroll as readonly string[]).includes("EMPLOYEE"),
    "export payroll no employee"
  );
  assert(HR_ROLES.includes("SUPER_ADMIN"), "hr roles");
  assert(PAYROLL_ROLES.includes("FINANCE"), "payroll roles");

  console.log("=== Phase 6 Must RBAC checks ===");
  console.log("OK canAccessPath matrix");
  console.log("OK pageRolesForPath");
  console.log("OK EXPORT_MODULE_ROLES");
  console.log("\nALL PASSED");
}

main();
