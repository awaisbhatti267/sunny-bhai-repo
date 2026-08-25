import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageTenant, employeeTenantWhere, companyTenantWhere } from "@/lib/tenant";

const EmployeeForm = dynamic(
  () => import("@/components/employees/EmployeeForm").then((m) => m.EmployeeForm),
  { loading: () => <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" /> }
);

export default async function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const empW = employeeTenantWhere(tenant.companyId);
  const co = companyTenantWhere(tenant.companyId);

  const [emp, departments, positions, managers] = await Promise.all([
    db.employee.findFirst({
      where: { id, ...empW },
      include: { user: { select: { role: true } } },
    }),
    db.department.findMany({ where: { isActive: true, ...co }, orderBy: { name: "asc" } }),
    db.position.findMany({ where: { isActive: true, ...co }, include: { department: true }, orderBy: { title: "asc" } }),
    db.employee.findMany({ where: { status: "ACTIVE", NOT: { id }, ...empW }, select: { id: true, firstName: true, lastName: true, empCode: true } }),
  ]);

  if (!emp) notFound();

  const defaultValues: Record<string, string> = {
    firstName: emp.firstName,
    lastName: emp.lastName,
    email: emp.email,
    phone: emp.phone ?? "",
    dateOfBirth: emp.dateOfBirth ? emp.dateOfBirth.toISOString().split("T")[0] : "",
    gender: emp.gender ?? "",
    nationalId: emp.nationalId ?? "",
    departmentId: emp.departmentId,
    positionId: emp.positionId,
    joiningDate: emp.joiningDate.toISOString().split("T")[0],
    confirmationDate: emp.confirmationDate ? emp.confirmationDate.toISOString().split("T")[0] : "",
    employmentType: emp.employmentType,
    workLocation: emp.workLocation,
    biometricPin: emp.biometricPin ?? "",
    status: emp.status,
    systemRole: emp.user?.role ?? "EMPLOYEE",
    basicSalary: String(emp.basicSalary),
    managerId: emp.managerId ?? "",
    address: emp.address ?? "",
    city: emp.city ?? "",
    country: emp.country ?? "",
    bankName: emp.bankName ?? "",
    bankAccount: emp.bankAccount ?? "",
    avatar: emp.avatar ?? "",
    cnicFront: emp.cnicFront ?? "",
    cnicBack: emp.cnicBack ?? "",
  };

  return (
    <div className="max-w-5xl">
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/dashboard/employees/${id}`} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Edit Employee — {emp.firstName} {emp.lastName}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{emp.empCode}</p>
        </div>
      </div>
      <EmployeeForm
        departments={departments}
        positions={positions}
        managers={managers}
        defaultValues={defaultValues}
        employeeId={id}
      />
    </div>
  );
}
