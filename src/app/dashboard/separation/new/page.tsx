import { db } from "@/lib/db";
import { SeparationForm } from "@/components/separation/SeparationForm";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";

export default async function NewSeparationPage() {
  const tenant = await requirePageTenant();
  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: { id: true, firstName: true, lastName: true, empCode: true, joiningDate: true, basicSalary: true, department: { select: { name: true } }, position: { select: { title: true } } },
    orderBy: { firstName: "asc" },
  });
  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Initiate Separation</h1>
        <p className="text-sm text-slate-500 mt-0.5">Process employee exit — resignation, termination, or retirement</p>
      </div>
      <SeparationForm employees={employees} />
    </div>
  );
}
