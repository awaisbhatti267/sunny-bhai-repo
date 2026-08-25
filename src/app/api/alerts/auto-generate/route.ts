import { db } from "@/lib/db";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import { serverError } from "@/lib/validate";

export async function POST() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const today = new Date();
    const companyId = tenant.companyId;
    const yearStart = new Date(today.getFullYear(), 0, 1);

    const [employees, existingAlerts] = await Promise.all([
      db.employee.findMany({
        where: { status: "ACTIVE", ...employeeTenantWhere(companyId) },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          joiningDate: true,
          confirmationDate: true,
        },
      }),
      db.alert.findMany({
        where: {
          companyId,
          type: { in: ["BIRTHDAY", "ANNIVERSARY", "PROBATION_END"] },
          OR: [
            { scheduledAt: { gte: yearStart } },
            { type: "PROBATION_END" },
          ],
        },
        select: { type: true, title: true },
      }),
    ]);

    const existingKeys = new Set(
      existingAlerts.map((a) => `${a.type}|${a.title}`)
    );

    const alertsToCreate: Array<{
      companyId: string;
      type: string;
      title: string;
      message: string;
      targetRole: string;
      scheduledAt: Date;
    }> = [];

    for (const emp of employees) {
      const name = `${emp.firstName} ${emp.lastName}`;

      if (emp.dateOfBirth) {
        const bday = new Date(emp.dateOfBirth);
        const nextBday = new Date(
          today.getFullYear(),
          bday.getMonth(),
          bday.getDate()
        );
        if (nextBday < today) nextBday.setFullYear(nextBday.getFullYear() + 1);
        const diffDays = Math.ceil(
          (nextBday.getTime() - today.getTime()) / (1000 * 3600 * 24)
        );
        if (diffDays <= 7) {
          const title = `Birthday: ${name}`;
          if (!existingKeys.has(`BIRTHDAY|${title}`)) {
            existingKeys.add(`BIRTHDAY|${title}`);
            alertsToCreate.push({
              companyId,
              type: "BIRTHDAY",
              title,
              message:
                diffDays === 0
                  ? `Today is ${name}'s birthday! Don't forget to wish them.`
                  : `${name}'s birthday is in ${diffDays} day${diffDays > 1 ? "s" : ""}!`,
              targetRole: "ALL",
              scheduledAt: nextBday,
            });
          }
        }
      }

      if (emp.joiningDate) {
        const join = new Date(emp.joiningDate);
        const nextAnniv = new Date(
          today.getFullYear(),
          join.getMonth(),
          join.getDate()
        );
        if (nextAnniv < today) nextAnniv.setFullYear(nextAnniv.getFullYear() + 1);
        const years = nextAnniv.getFullYear() - join.getFullYear();
        const diffDays = Math.ceil(
          (nextAnniv.getTime() - today.getTime()) / (1000 * 3600 * 24)
        );
        if (diffDays <= 7 && years > 0) {
          const title = `Work Anniversary: ${name}`;
          if (!existingKeys.has(`ANNIVERSARY|${title}`)) {
            existingKeys.add(`ANNIVERSARY|${title}`);
            alertsToCreate.push({
              companyId,
              type: "ANNIVERSARY",
              title,
              message: `${name} completes ${years} year${years > 1 ? "s" : ""} with the company ${diffDays === 0 ? "today" : `in ${diffDays} day${diffDays > 1 ? "s" : ""}`}!`,
              targetRole: "HR_MANAGER",
              scheduledAt: nextAnniv,
            });
          }
        }
      }

      if (emp.confirmationDate) {
        const confDate = new Date(emp.confirmationDate);
        const diffDays = Math.ceil(
          (confDate.getTime() - today.getTime()) / (1000 * 3600 * 24)
        );
        if (diffDays >= 0 && diffDays <= 14) {
          const title = `Confirmation Due: ${name}`;
          if (!existingKeys.has(`PROBATION_END|${title}`)) {
            existingKeys.add(`PROBATION_END|${title}`);
            alertsToCreate.push({
              companyId,
              type: "PROBATION_END",
              title,
              message: `${name}'s confirmation date is ${diffDays === 0 ? "today" : `in ${diffDays} day${diffDays > 1 ? "s" : ""}`}.`,
              targetRole: "HR_MANAGER",
              scheduledAt: confDate,
            });
          }
        }
      }
    }

    if (alertsToCreate.length === 0) {
      return Response.json({
        success: true,
        created: 0,
        message: "No new alerts needed",
      });
    }

    await db.alert.createMany({ data: alertsToCreate });
    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("alerts");
    return Response.json({ success: true, created: alertsToCreate.length });
  } catch (err) {
    return serverError("alerts/auto-generate", err, "Failed to generate alerts");
  }
}
