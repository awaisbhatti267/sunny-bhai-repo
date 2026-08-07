/** Central RBAC roles, nav gates, and module permissions for Phase 6. */

export const ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "DEPT_HEAD",
  "EMPLOYEE",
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

/** Company admins (register/seed SUPER_ADMIN is company-scoped, not platform-wide). */
export const HR_ROLES = ["SUPER_ADMIN", "HR_MANAGER"] as const;
export const PAYROLL_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "FINANCE"] as const;
export const APPROVER_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "DEPT_HEAD"] as const;
export const RECRUIT_ROLES = ["SUPER_ADMIN", "HR_MANAGER", "RECRUITER"] as const;
export const ADMIN_ROLES = ["SUPER_ADMIN", "HR_MANAGER"] as const;
/** Who can assign tasks to others / see all company tasks. */
export const TASK_MANAGER_ROLES = [
  "SUPER_ADMIN",
  "HR_MANAGER",
  "DEPT_HEAD",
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
  "/dashboard/employees": [...HR_ROLES, "RECRUITER", "DEPT_HEAD", "FINANCE"],
  "/dashboard/attendance": ROLES,
  "/dashboard/leave": ROLES,
  "/dashboard/payroll": PAYROLL_ROLES,
  "/dashboard/performance": [...APPROVER_ROLES, "EMPLOYEE"],
  "/dashboard/training": ROLES,
  "/dashboard/tasks": ROLES,
  "/dashboard/expense": ROLES,
  "/dashboard/travel": ROLES,
  "/dashboard/helpdesk": ROLES,
  "/dashboard/hr-letters": HR_ROLES,
  "/dashboard/separation": HR_ROLES,
  "/dashboard/alerts": HR_ROLES,
  "/dashboard/reports": [...HR_ROLES, "FINANCE", "DEPT_HEAD"],
  "/dashboard/settings": HR_ROLES,
};

export function canAccessPath(role: string, pathname: string): boolean {
  if (!isRole(role)) return false;
  // Longest matching prefix in NAV_ROLE_MAP
  const keys = Object.keys(NAV_ROLE_MAP).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (pathname === key || pathname.startsWith(key + "/")) {
      return (NAV_ROLE_MAP[key] as readonly string[]).includes(role);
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
  tasks: [...HR_ROLES, "DEPT_HEAD"],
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
  { prefix: "/dashboard/settings", roles: HR_ROLES },
  { prefix: "/dashboard/payroll", roles: PAYROLL_ROLES },
  { prefix: "/dashboard/separation", roles: HR_ROLES },
  { prefix: "/dashboard/manpower", roles: HR_ROLES },
  { prefix: "/dashboard/hr-letters", roles: HR_ROLES },
  { prefix: "/dashboard/alerts", roles: HR_ROLES },
  { prefix: "/dashboard/onboarding", roles: HR_ROLES },
  { prefix: "/dashboard/employees/new", roles: [...HR_ROLES, "RECRUITER"] },
  { prefix: "/dashboard/recruitment", roles: RECRUIT_ROLES },
  { prefix: "/dashboard/reports", roles: [...HR_ROLES, "FINANCE", "DEPT_HEAD"] },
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
