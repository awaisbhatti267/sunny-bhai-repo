import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  canAccessDailyCards,
  formatWorkDate,
  parseWorkDateParam,
} from "@/lib/task-submit";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { serverError } from "@/lib/validate";

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    if (!(await canAccessDailyCards(tenant))) {
      return apiError(
        "Daily team cards are for managers, HR, and team leads",
        403,
        "FORBIDDEN"
      );
    }

    const { searchParams } = new URL(req.url);
    const workDate = parseWorkDateParam(searchParams.get("date"));
    const ctx = await resolveTaskAssignContext(tenant);

    const nextDay = new Date(workDate);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);

    const where =
      ctx.scope === "COMPANY"
        ? {
            companyId: tenant.companyId,
            workDate: { gte: workDate, lt: nextDay },
          }
        : {
            companyId: tenant.companyId,
            workDate: { gte: workDate, lt: nextDay },
            OR: [
              { submittedById: { in: ctx.assignableIds } },
              ...(ctx.myEmployeeId
                ? [{ task: { assignedById: ctx.myEmployeeId } }]
                : []),
            ],
          };

    const submissions = await db.taskSubmission.findMany({
      where,
      select: {
        id: true,
        notes: true,
        linkUrl: true,
        status: true,
        workDate: true,
        createdAt: true,
        reviewedAt: true,
        reviewNote: true,
        submittedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
        task: {
          select: {
            id: true,
            title: true,
            priority: true,
            status: true,
            assignedById: true,
            assigner: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    type EmpGroup = {
      employee: (typeof submissions)[0]["submittedBy"];
      submissions: typeof submissions;
      pending: number;
      accepted: number;
      changes: number;
    };

    const byEmp = new Map<string, EmpGroup>();
    for (const s of submissions) {
      const key = s.submittedBy.id;
      let g = byEmp.get(key);
      if (!g) {
        g = {
          employee: s.submittedBy,
          submissions: [],
          pending: 0,
          accepted: 0,
          changes: 0,
        };
        byEmp.set(key, g);
      }
      g.submissions.push(s);
      if (s.status === "PENDING") g.pending += 1;
      else if (s.status === "ACCEPTED") g.accepted += 1;
      else if (s.status === "CHANGES_REQUESTED") g.changes += 1;
    }

    const groups = Array.from(byEmp.values()).sort((a, b) =>
      a.employee.firstName.localeCompare(b.employee.firstName)
    );

    return Response.json({
      success: true,
      date: formatWorkDate(workDate),
      groups,
      totals: {
        employees: groups.length,
        submissions: submissions.length,
        pending: submissions.filter((s) => s.status === "PENDING").length,
        accepted: submissions.filter((s) => s.status === "ACCEPTED").length,
      },
    });
  } catch (err) {
    return serverError("tasks/daily", err, "Failed to load daily cards");
  }
}
