import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant, employeeTenantWhere } from "@/lib/tenant";
import { serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";

/**
 * Super Admin only: permanently remove employee + login and related rows.
 * Irreversible.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  const { id } = await params;
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const emp = await db.employee.findFirst({
      where: { id, ...employeeTenantWhere(tenant.companyId) },
      select: {
        id: true,
        userId: true,
        email: true,
        empCode: true,
        user: { select: { role: true } },
      },
    });
    if (!emp) return apiError("Employee not found", 404, "NOT_FOUND");

    if (emp.userId === tenant.userId) {
      return apiError("You cannot permanently delete your own account", 400);
    }

    if (emp.user?.role === "SUPER_ADMIN") {
      return apiError("Cannot permanently delete a Super Admin account", 403);
    }

    await db.$transaction(async (tx) => {
      await tx.employee.updateMany({
        where: { managerId: id },
        data: { managerId: null },
      });

      // Task submissions / tasks
      await tx.taskSubmission.deleteMany({
        where: { OR: [{ submittedById: id }, { reviewedById: id }] },
      });
      const tasks = await tx.task.findMany({
        where: { OR: [{ assigneeId: id }, { assignedById: id }] },
        select: { id: true },
      });
      const taskIds = tasks.map((t) => t.id);
      if (taskIds.length) {
        await tx.taskComment.deleteMany({ where: { taskId: { in: taskIds } } });
        await tx.taskSubmission.deleteMany({
          where: { taskId: { in: taskIds } },
        });
        await tx.task.deleteMany({ where: { id: { in: taskIds } } });
      }

      await tx.overtimeRecord.deleteMany({ where: { employeeId: id } });
      await tx.payrollAdjustment.deleteMany({ where: { employeeId: id } });
      await tx.payrollRecord.deleteMany({ where: { employeeId: id } });

      await tx.attendancePresenceSegment.deleteMany({
        where: { employeeId: id },
      });
      await tx.attendanceRegularizationRequest.deleteMany({
        where: { employeeId: id },
      });
      await tx.attendance.deleteMany({ where: { employeeId: id } });
      await tx.physicalAttendance.deleteMany({ where: { employeeId: id } });
      await tx.biometricPunch.deleteMany({ where: { employeeId: id } });

      await tx.leaveRequest.deleteMany({ where: { employeeId: id } });
      await tx.payslipRequest.deleteMany({ where: { employeeId: id } });
      await tx.profileChangeRequest.deleteMany({ where: { employeeId: id } });

      await tx.performanceReview.deleteMany({
        where: { OR: [{ employeeId: id }, { reviewerId: id }] },
      });
      await tx.employeeTraining.deleteMany({ where: { employeeId: id } });
      await tx.expenseClaim.deleteMany({ where: { employeeId: id } });
      await tx.ticket.deleteMany({ where: { employeeId: id } });
      await tx.travelRequest.deleteMany({ where: { employeeId: id } });
      await tx.hRLetter.deleteMany({ where: { employeeId: id } });
      await tx.exitRecord.deleteMany({ where: { employeeId: id } });
      await tx.onboardingChecklist.deleteMany({ where: { employeeId: id } });
      await tx.employeeDocument.deleteMany({ where: { employeeId: id } });
      await tx.emergencyContact.deleteMany({ where: { employeeId: id } });

      await tx.employee.delete({ where: { id } });
      await tx.user.delete({ where: { id: emp.userId } });
    });

    revalidateModule("employees", ["/dashboard/employees"]);

    return Response.json({
      success: true,
      deleted: true,
      email: emp.email,
      empCode: emp.empCode,
    });
  } catch (err) {
    return serverError(
      "employees/[id]/permanent-delete",
      err,
      "Permanent delete failed — check linked records or try again"
    );
  }
}
