import { db } from "@/lib/db";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";
import { HR_ROLES, hasAnyRole } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { PasswordResetsPanel } from "@/components/settings/PasswordResetsPanel";

export default async function PasswordResetsPage() {
  const tenant = await requirePageTenant();
  if (!hasAnyRole(tenant.role, HR_ROLES)) {
    redirect("/dashboard/settings");
  }

  const employees = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(tenant.companyId),
      status: { not: "TERMINATED" },
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: {
      id: true,
      empCode: true,
      firstName: true,
      lastName: true,
      email: true,
      status: true,
      user: { select: { role: true } },
    },
  });

  return (
    <PasswordResetsPanel
      employees={employees.map((e) => ({
        id: e.id,
        empCode: e.empCode,
        firstName: e.firstName,
        lastName: e.lastName,
        email: e.email,
        status: e.status,
        role: e.user?.role ?? "EMPLOYEE",
      }))}
    />
  );
}
