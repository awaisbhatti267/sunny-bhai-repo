/** Central RBAC roles, nav gates, and module permissions for Phase 6. */

export const ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  /** Same HR module access as HR_MANAGER, but NOT company-wide task/project visibility. */
  "HR",
  "DEPT_HEAD",
  "COMPANY_PM",
  "EMPLOYEE",
  "GENERAL_MANAGER",
  "RECRUITER",
  "FINANCE",
] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function hasAnyRole(
  role: string | null | undefined,
  allow: readonly string[]
): boolean {
  return !!role && allow.includes(role);
}

/**
 * HR-capable roles (employees, settings, letters, etc.).
 * Includes new `HR` (same as HR_MANAGER for these modules).
 */
export const HR_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "HR"] as const;
export const PAYROLL_ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "HR",
  "FINANCE",
] as const;
export const APPROVER_ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "HR",
  "DEPT_HEAD",
] as const;
export const RECRUIT_ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "HR",
  "RECRUITER",
] as const;
export const ADMIN_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "HR"] as const;

/**
 * Company Project Manager roles — can assign tasks to non-admin employees company-wide.
 */
export const COMPANY_PM_ROLES = ["COMPANY_PM"] as const;

/**
 * Who can see / assign ALL company tasks on the board (full project view).
 * Only SUPER_ADMIN. HR / Head of HR do not get the full board.
 */
export const TASK_MANAGER_ROLES = ["SUPER_ADMIN"] as const;

/**
 * Who may assign a task to ANY active employee (Assign To dropdown).
 * Board visibility is still limited unless they are SUPER_ADMIN / PM / TL.
 */
export const TASK_ASSIGN_ALL_ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "HR",
  "DEPT_HEAD",
  "COMPANY_PM",
] as const;

export type NavPermission =
  | "all"
  | "hr"
  | "payroll"
  | "approver"
  | "recruit"
  | "finance_or_hr";

/** Sidebar href → who can see it. Missing = all authenticated. */
export const NAV_ROLE_MAP: Record<string, readonly Role[]> = {
  "/dashboard": ROLES,
  "/dashboard/manpower": HR_ROLES,
  "/dashboard/recruitment": RECRUIT_ROLES,
  "/dashboard/onboarding": HR_ROLES,
  "/dashboard/employees": [...HR_ROLES, "RECRUITER", "DEPT_HEAD", "FINANCE", "COMPANY_PM"],
  "/dashboard/attendance": ROLES,
  "/dashboard/attendance/physical": [
    ...HR_ROLES,
    "DEPT_HEAD",
    "FINANCE",
    "RECRUITER",
  ],
  "/dashboard/attendance/regularization": ROLES,
  "/dashboard/leave": ROLES,
  "/dashboard/payroll": PAYROLL_ROLES,
  "/dashboard/payroll/payslip-requests": [...HR_ROLES, "FINANCE"],
  "/dashboard/payroll/overtime": [...HR_ROLES, "FINANCE"],
  "/dashboard/my-earnings": ROLES,
  "/dashboard/my-payslips": ROLES,
  "/dashboard/settings/payroll": [...HR_ROLES, "FINANCE"],
  "/dashboard/performance": [...APPROVER_ROLES, "EMPLOYEE"],
  "/dashboard/training": ROLES,
  "/dashboard/tasks": ROLES,
  "/dashboard/expense": ROLES,
  "/dashboard/travel": ROLES,
  "/dashboard/helpdesk": ROLES,
  "/dashboard/hr-letters": HR_ROLES,
  "/dashboard/separation": HR_ROLES,
  "/dashboard/community/moderation": ["SUPER_ADMIN"] as const,
  "/dashboard/community": ROLES,
  "/dashboard/alerts": HR_ROLES,
  "/dashboard/invoices": ["SUPER_ADMIN"] as const,
  "/dashboard/reports": [...HR_ROLES, "FINANCE", "DEPT_HEAD"],
  "/dashboard/settings": ROLES,
  "/dashboard/settings/profile-requests": HR_ROLES,
  "/dashboard/settings/passwords": HR_ROLES,
  "/dashboard/settings/departments": HR_ROLES,
  "/dashboard/settings/positions": HR_ROLES,
  "/dashboard/settings/leave-types": HR_ROLES,
  "/dashboard/settings/holidays": HR_ROLES,
  "/dashboard/settings/letters": HR_ROLES,
};

export function canAccessPath(role: string, pathname: string): boolean {
  // Fallback to EMPLOYEE if role is invalid/missing (prevents all sidebar items from disappearing)
  const validRole = isRole(role) ? role : "EMPLOYEE";
  // Longest matching prefix in NAV_ROLE_MAP
  const keys = Object.keys(NAV_ROLE_MAP).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (pathname === key || pathname.startsWith(key + "/")) {
      return (NAV_ROLE_MAP[key] as readonly string[]).includes(validRole);
    }
  }
  return true;
}

/** CSV export module → allowed roles */
export const EXPORT_MODULE_ROLES: Record<string, readonly string[]> = {
  attendance: APPROVER_ROLES,
  leave: APPROVER_ROLES,
  payroll: PAYROLL_ROLES,
  employees: [...HR_ROLES, "RECRUITER", "FINANCE"],
  tasks: [...TASK_MANAGER_ROLES],
  recruitment: RECRUIT_ROLES,
  training: HR_ROLES,
  performance: APPROVER_ROLES,
  expense: [...HR_ROLES, "FINANCE"],
  travel: [...HR_ROLES, "FINANCE"],
  separation: HR_ROLES,
  "hr-letters": HR_ROLES,
  alerts: HR_ROLES,
};

/** Sensitive dashboard route prefixes that need server-side role redirect */
export const PAGE_ROLE_GUARDS: { prefix: string; roles: readonly string[] }[] = [
  // Company admin sub-settings stay HR-only (longer prefixes win)
  { prefix: "/dashboard/settings/departments", roles: HR_ROLES },
  { prefix: "/dashboard/settings/positions", roles: HR_ROLES },
  { prefix: "/dashboard/settings/leave-types", roles: HR_ROLES },
  { prefix: "/dashboard/settings/holidays", roles: HR_ROLES },
  { prefix: "/dashboard/settings/letters", roles: HR_ROLES },
  { prefix: "/dashboard/settings/profile-requests", roles: HR_ROLES },
  { prefix: "/dashboard/settings/passwords", roles: HR_ROLES },
  // Main settings = My Profile for everyone
  { prefix: "/dashboard/settings", roles: ROLES },
  { prefix: "/dashboard/payroll", roles: PAYROLL_ROLES },
  { prefix: "/dashboard/separation", roles: HR_ROLES },
  { prefix: "/dashboard/manpower", roles: HR_ROLES },
  { prefix: "/dashboard/hr-letters", roles: HR_ROLES },
  { prefix: "/dashboard/alerts", roles: HR_ROLES },
  { prefix: "/dashboard/invoices", roles: ["SUPER_ADMIN"] },
  { prefix: "/dashboard/community/moderation", roles: ["SUPER_ADMIN"] },
  { prefix: "/dashboard/onboarding", roles: HR_ROLES },
  { prefix: "/dashboard/employees/import", roles: [...HR_ROLES, "RECRUITER"] },
  { prefix: "/dashboard/employees/new", roles: [...HR_ROLES, "RECRUITER"] },
  // Directory / profiles — not for EMPLOYEE (ESS must not see coworker PII)
  {
    prefix: "/dashboard/employees",
    roles: [...HR_ROLES, "RECRUITER", "DEPT_HEAD", "FINANCE"],
  },
  { prefix: "/dashboard/recruitment", roles: RECRUIT_ROLES },
  { prefix: "/dashboard/reports", roles: [...HR_ROLES, "FINANCE", "DEPT_HEAD"] },
  { prefix: "/dashboard/performance/new", roles: APPROVER_ROLES },
  { prefix: "/dashboard/training/new", roles: HR_ROLES },
  // HR bulk mark / calendar — employees use ESS clock on /dashboard/attendance
  {
    prefix: "/dashboard/attendance/mark",
    roles: [...HR_ROLES, "DEPT_HEAD", "FINANCE", "RECRUITER"],
  },
  {
    prefix: "/dashboard/attendance/calendar",
    roles: [...HR_ROLES, "DEPT_HEAD", "FINANCE", "RECRUITER"],
  },
  {
    prefix: "/dashboard/attendance/physical",
    roles: [...HR_ROLES, "DEPT_HEAD", "FINANCE", "RECRUITER"],
  },
  // Regularization: all roles (employees submit; HR reviews in-page)
  { prefix: "/dashboard/attendance/regularization", roles: ROLES },
  { prefix: "/dashboard/my-payslips", roles: ROLES },
  { prefix: "/dashboard/my-earnings", roles: ROLES },
  {
    prefix: "/dashboard/payroll/payslip-requests",
    roles: [...HR_ROLES, "FINANCE"],
  },
  {
    prefix: "/dashboard/payroll/overtime",
    roles: [...HR_ROLES, "FINANCE"],
  },
  {
    prefix: "/dashboard/settings/payroll",
    roles: [...HR_ROLES, "FINANCE"],
  },
];

export function pageRolesForPath(pathname: string): readonly string[] | null {
  const sorted = [...PAGE_ROLE_GUARDS].sort(
    (a, b) => b.prefix.length - a.prefix.length
  );
  for (const g of sorted) {
    if (pathname === g.prefix || pathname.startsWith(g.prefix + "/")) {
      return g.roles;
    }
  }
  return null;
}
