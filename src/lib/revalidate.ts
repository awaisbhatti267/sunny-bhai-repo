import { revalidatePath, revalidateTag } from "next/cache";

export type RevalidateModule =
  | "leave"
  | "expense"
  | "travel"
  | "tickets"
  | "tasks"
  | "attendance"
  | "payroll"
  | "holidays"
  | "settings"
  | "hr-letters"
  | "employees"
  | "recruitment"
  | "training"
  | "onboarding"
  | "manpower"
  | "alerts"
  | "reports"
  | "performance"
  | "separation"
  | "community"
  | "invoices";

const MODULE_PATHS: Record<RevalidateModule, string[]> = {
  leave: ["/dashboard/leave"],
  expense: ["/dashboard/expense"],
  travel: ["/dashboard/travel"],
  tickets: ["/dashboard/helpdesk"],
  tasks: ["/dashboard/tasks", "/dashboard/tasks/daily"],
  attendance: ["/dashboard/attendance", "/dashboard/attendance/mark", "/dashboard/attendance/calendar"],
  payroll: ["/dashboard/payroll"],
  holidays: ["/dashboard/settings"],
  settings: ["/dashboard/settings"],
  "hr-letters": ["/dashboard/hr-letters"],
  employees: ["/dashboard/employees"],
  recruitment: ["/dashboard/recruitment"],
  training: ["/dashboard/training"],
  onboarding: ["/dashboard/onboarding"],
  manpower: ["/dashboard/manpower"],
  alerts: ["/dashboard/alerts"],
  reports: ["/dashboard/reports"],
  performance: ["/dashboard/performance"],
  separation: ["/dashboard/separation"],
  community: ["/dashboard/community"],
  invoices: ["/dashboard/invoices"],
};

/** Invalidate RSC segments for a module (and optional detail path). */
export function revalidateModule(
  module: RevalidateModule,
  extraPaths: string[] = []
) {
  for (const path of MODULE_PATHS[module]) {
    try {
      revalidatePath(path);
    } catch {
      /* scripts / tests outside a Next request */
    }
  }
  for (const path of extraPaths) {
    try {
      revalidatePath(path);
    } catch {
      /* scripts / tests outside a Next request */
    }
  }
  try {
    revalidateTag(module, "max");
    revalidateTag("dash-stats", "max");
    revalidateTag("pending-inbox", "max");
  } catch {
    /* scripts / tests outside a Next request */
  }
}
