import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { requirePageTenant, employeeTenantWhere, companyTenantWhere } from "@/lib/tenant";

const EmployeeForm = dynamic(
  () => import("@/components/employees/EmployeeForm").then((m) => m.EmployeeForm),
  { loading: () => <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" /> }
);

export default async function NewEmployeePage() {
  const tenant = await requirePageTenant();
  const empW = employeeTenantWhere(tenant.companyId);
  const co = companyTenantWhere(tenant.companyId);

  const [departments, positions, employees] = await Promise.all([
    db.department.findMany({ where: { isActive: true, ...co }, orderBy: { name: "asc" } }),
    db.position.findMany({ where: { isActive: true, ...co }, include: { department: true }, orderBy: { title: "asc" } }),
    db.employee.findMany({ where: { status: "ACTIVE", ...empW }, select: { id: true, firstName: true, lastName: true, empCode: true }, orderBy: { firstName: "asc" } }),
  ]);

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Add New Employee</h1>
        <p className="text-sm text-slate-500 mt-0.5">Fill in the complete employee profile</p>
      </div>
      <EmployeeForm departments={departments} positions={positions} managers={employees} />
    </div>
  );
}
