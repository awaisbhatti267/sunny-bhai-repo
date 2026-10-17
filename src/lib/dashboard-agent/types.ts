export type GraphKind = "employee" | "hr" | "admin";

export type AgentContext = {
  userId: string;
  companyId: string;
  role: string;
  graphKind: GraphKind;
};

export type AgentConfirm = {
  tool: string;
  args: Record<string, unknown>;
  preview: string;
};

export type ToolOutcome = {
  ok: boolean;
  text: string;
  confirm?: AgentConfirm;
  /** Verified backend data used by a scoped response formatter. */
  data?: unknown;
};

export const WRITE_TOOLS = new Set([
  "apply_leave",
  "submit_regularization",
  "submit_expense",
  "submit_travel",
  "submit_ticket",
  "submit_profile",
  "clock_in",
  "clock_out",
  "submit_task",
  "request_payslip",
  "enroll_training",
  "community_dm",
  "community_post",
  "request_review",
  "mark_attendance",
  "decide_leave",
  "decide_regularization",
  "decide_expense",
  "decide_travel",
  "decide_ticket",
  "decide_payslip",
  "decide_profile",
  "assign_task",
  "run_payroll",
  "mark_paid",
  "issue_letter",
  "send_alert",
  "create_employee",
  "edit_employee",
  "set_employee_status",
  "reset_password",
  "move_applicant",
  "start_review",
  "start_separation",
  "bulk_mark_attendance",
  "add_holiday",
  "add_department",
  "add_leave_type",
]);

const HR_OPS_TOOLS = [
  "find_employee",
  "mark_attendance",
  "pending_leave",
  "pending_inbox",
  "pending_tickets",
  "decide_leave",
  "decide_regularization",
  "decide_expense",
  "decide_travel",
  "decide_ticket",
  "decide_payslip",
  "decide_profile",
  "leave_balance_of",
  "assign_task",
  "given_tasks",
  "payroll_status",
  "employee_pay",
  "overtime_pending",
  "run_payroll",
  "mark_paid",
  "team_attendance",
  "who_on_leave",
  "leave_approved_count",
  "my_today",
  "issue_letter",
  "send_alert",
  "reports_snapshot",
  "onboarding_status",
  "recruitment_status",
  "create_employee",
  "edit_employee",
  "set_employee_status",
  "reset_password",
  "attendance_history",
  "manpower_status",
  "move_applicant",
  "start_review",
  "training_status",
  "start_separation",
  "bulk_mark_attendance",
  "biometric_status",
  "add_holiday",
  "add_department",
  "add_leave_type",
] as const;

const EMPLOYEE_TOOLS = [
  "my_today",
  "leave_balance",
  "apply_leave",
  "my_pay",
  "my_tasks",
  "submit_task",
  "my_training",
  "my_reviews",
  "my_requests",
  "my_inbox",
  "submit_regularization",
  "submit_expense",
  "submit_travel",
  "submit_ticket",
  "submit_profile",
  "clock_in",
  "clock_out",
  "request_payslip",
  "enroll_training",
  "community_dm",
  "community_post",
  "request_review",
] as const;

export const TOOLS_BY_GRAPH: Record<GraphKind, readonly string[]> = {
  employee: EMPLOYEE_TOOLS,
  hr: HR_OPS_TOOLS,
  admin: HR_OPS_TOOLS,
};
