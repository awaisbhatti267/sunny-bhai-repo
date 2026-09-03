import { db } from "@/lib/db";
import { startOfLocalDay } from "@/lib/dates";
import { countCommunityUnread } from "@/lib/community";
import {
  APPROVER_ROLES,
  hasAnyRole,
  HR_ROLES,
  PAYROLL_ROLES,
} from "@/lib/rbac";
import { viaEmployee } from "@/lib/tenant";

export type PendingCountKey =
  | "leave"
  | "profile"
  | "payslip"
  | "regularization"
  | "expense"
  | "travel"
  | "tickets"
  | "tasks"
  | "alerts"
  | "community";

export type PendingInboxItem = {
  key: PendingCountKey;
  label: string;
  count: number;
  href: string;
};

export type PendingApprovalsResult = {
  total: number;
  items: PendingInboxItem[];
  counts: Record<PendingCountKey, number>;
  /** href → count for sidebar badges */
  byHref: Record<string, number>;
};

const EMPTY_COUNTS: Record<PendingCountKey, number> = {
  leave: 0,
  profile: 0,
  payslip: 0,
  regularization: 0,
  expense: 0,
  travel: 0,
  tickets: 0,
  tasks: 0,
  alerts: 0,
  community: 0,
};

function alertAudienceWhere(
  role: string,
  isHr: boolean,
  myDepartmentId: string | null
) {
  if (isHr) return {};
  return {
    AND: [
      {
        OR: [
          { targetRole: "ALL" },
          { targetRole: "EMPLOYEE" },
          { targetRole: role },
        ],
      },
      {
        OR: [
          { targetDepartmentId: null },
          ...(myDepartmentId
            ? [{ targetDepartmentId: myDepartmentId }]
            : []),
        ],
      },
    ],
  };
}

/**
 * Role-aware pending approval / request counts for dashboard, bell, sidebar.
 * Reviewers see company-wide queues; employees see their own pending items.
 * Also includes Help Desk tickets, audience alerts, and community unread.
 */
export async function getPendingApprovals(params: {
  companyId: string;
  role: string;
  userId: string;
}): Promise<PendingApprovalsResult> {
  const { companyId, role, userId } = params;
  const viaEmp = viaEmployee(companyId);
  const isHr = hasAnyRole(role, HR_ROLES);
  const canApproveLeave = hasAnyRole(role, APPROVER_ROLES);
  const canPayslip = hasAnyRole(role, [...HR_ROLES, ...PAYROLL_ROLES]);
  const canRegularize = hasAnyRole(role, [
    ...HR_ROLES,
    ...APPROVER_ROLES,
    "FINANCE",
  ]);
  const reviewerView = isHr || canApproveLeave || canPayslip || canRegularize;

  const me = await db.employee.findFirst({
    where: { userId, user: { companyId } },
    select: { id: true, departmentId: true },
  });

  const self = me ? { employeeId: me.id } : { employeeId: "__none__" };
  const startOfToday = startOfLocalDay();
  const alertAudience = alertAudienceWhere(
    role,
    isHr,
    me?.departmentId ?? null
  );

  const [
    leave,
    profile,
    payslip,
    regularization,
    expense,
    travel,
    tickets,
    tasks,
    alerts,
    community,
  ] = await Promise.all([
    db.leaveRequest.count({
      where: {
        status: "PENDING",
        ...(reviewerView && canApproveLeave ? viaEmp : self),
      },
    }),
    isHr
      ? db.profileChangeRequest.count({
          where: {
            companyId,
            status: "PENDING",
            ...(role === "SUPER_ADMIN"
              ? {}
              : {
                  employee: {
                    user: {
                      role: { notIn: ["HR", "HR_MANAGER", "SUPER_ADMIN"] },
                    },
                  },
                }),
          },
        })
      : me
        ? db.profileChangeRequest.count({
            where: { companyId, employeeId: me.id, status: "PENDING" },
          })
        : Promise.resolve(0),
    canPayslip
      ? db.payslipRequest.count({
          where: { companyId, status: "PENDING" },
        })
      : me
        ? db.payslipRequest.count({
            where: { companyId, employeeId: me.id, status: "PENDING" },
          })
        : Promise.resolve(0),
    canRegularize
      ? db.attendanceRegularizationRequest.count({
          where: { companyId, status: "PENDING" },
        })
      : me
        ? db.attendanceRegularizationRequest.count({
            where: { companyId, employeeId: me.id, status: "PENDING" },
          })
        : Promise.resolve(0),
    db.expenseClaim.count({
      where: {
        status: "PENDING",
        ...(reviewerView && (isHr || canApproveLeave) ? viaEmp : self),
      },
    }),
    db.travelRequest.count({
      where: {
        status: "PENDING",
        ...(reviewerView && (isHr || canApproveLeave) ? viaEmp : self),
      },
    }),
    // Match Help Desk page: company-wide open / in-progress tickets
    db.ticket.count({
      where: {
        status: { in: ["OPEN", "IN_PROGRESS"] },
        ...viaEmp,
      },
    }),
    me
      ? db.task.count({
          where: {
            companyId,
            assigneeId: me.id,
            status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] },
          },
        })
      : Promise.resolve(0),
    db.alert.count({
      where: {
        companyId,
        isSent: false,
        scheduledAt: { gte: startOfToday },
        ...alertAudience,
      },
    }),
    countCommunityUnread(companyId, userId),
  ]);

  const counts: Record<PendingCountKey, number> = {
    leave,
    profile,
    payslip,
    regularization,
    expense,
    travel,
    tickets,
    tasks,
    alerts,
    community,
  };

  const alertsHref = isHr ? "/dashboard/alerts" : "/dashboard";

  const catalog: {
    key: PendingCountKey;
    label: string;
    href: string;
    show: boolean;
  }[] = [
    {
      key: "leave",
      label:
        reviewerView && canApproveLeave
          ? "Leave approvals"
          : "My leave requests",
      href: "/dashboard/leave",
      show: true,
    },
    {
      key: "profile",
      label: isHr ? "Profile requests" : "My profile requests",
      href: isHr
        ? "/dashboard/settings/profile-requests"
        : "/dashboard/settings",
      show: isHr || !!me,
    },
    {
      key: "payslip",
      label: canPayslip ? "Payslip requests" : "My payslip requests",
      href: canPayslip
        ? "/dashboard/payroll/payslip-requests"
        : "/dashboard/my-payslips",
      show: canPayslip || !!me,
    },
    {
      key: "regularization",
      label: canRegularize ? "Attendance fixes" : "My attendance fixes",
      href: "/dashboard/attendance/regularization",
      show: true,
    },
    {
      key: "expense",
      label:
        reviewerView && (isHr || canApproveLeave)
          ? "Expense claims"
          : "My expenses",
      href: "/dashboard/expense",
      show: true,
    },
    {
      key: "travel",
      label:
        reviewerView && (isHr || canApproveLeave)
          ? "Travel requests"
          : "My travel",
      href: "/dashboard/travel",
      show: true,
    },
    {
      key: "tickets",
      label: "Help Desk tickets",
      href: "/dashboard/helpdesk",
      show: true,
    },
    {
      key: "tasks",
      label: "My tasks",
      href: "/dashboard/tasks",
      show: !!me,
    },
    {
      key: "alerts",
      label: isHr ? "Alerts & events" : "Company alerts",
      href: alertsHref,
      show: true,
    },
    {
      key: "community",
      label: "Community unread",
      href: "/dashboard/community",
      show: true,
    },
  ];

  const items = catalog
    .filter((c) => c.show && counts[c.key] > 0)
    .map((c) => ({
      key: c.key,
      label: c.label,
      count: counts[c.key],
      href: c.href,
    }));

  const byHref: Record<string, number> = {};
  for (const c of catalog) {
    if (!c.show) continue;
    const n = counts[c.key];
    if (n > 0) byHref[c.href] = (byHref[c.href] ?? 0) + n;
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return { total, items, counts, byHref };
}

/** Lightweight company-wide pending counts for HR dashboard cards (cached). */
export async function loadHrPendingExtras(companyId: string) {
  const viaEmp = viaEmployee(companyId);
  const [profilePending, payslipPending, regularizationPending, travelPending] =
    await Promise.all([
      db.profileChangeRequest.count({
        where: { companyId, status: "PENDING" },
      }),
      db.payslipRequest.count({
        where: { companyId, status: "PENDING" },
      }),
      db.attendanceRegularizationRequest.count({
        where: { companyId, status: "PENDING" },
      }),
      db.travelRequest.count({
        where: { status: "PENDING", ...viaEmp },
      }),
    ]);

  return {
    profilePending,
    payslipPending,
    regularizationPending,
    travelPending,
  };
}

export { EMPTY_COUNTS };
