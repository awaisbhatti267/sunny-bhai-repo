import { db } from "@/lib/db";
import { MarkAttendanceForm } from "@/components/attendance/MarkAttendanceForm";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";

export default async function MarkAttendancePage() {
  const tenant = await requirePageTenant();
  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: { id: true, firstName: true, lastName: true, empCode: true, department: { select: { name: true } } },
    orderBy: { firstName: "asc" },
  });

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Mark Attendance</h1>
        <p className="text-sm text-slate-500 mt-0.5">Record employee attendance, check-in and check-out times</p>
      </div>
      <MarkAttendanceForm employees={employees} />
    </div>
  );
}
