import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTenant, companyTenantWhere } from "@/lib/tenant";

const DeptManager = dynamic(
  () => import("@/components/settings/DeptManager").then((m) => m.DeptManager),
  { loading: () => <div className="h-48 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function DepartmentsPage() {
  const tenant = await getTenant();
  const departments = await db.department.findMany({
    where: companyTenantWhere(tenant?.companyId ?? null),
    include: { _count: { select: { employees: true, positions: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/settings" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Departments</h1>
          <p className="text-sm text-slate-500">{departments.length} departments configured</p>
        </div>
      </div>
      <DeptManager departments={departments.map(d => ({ id: d.id, name: d.name, code: d.code, description: d.description ?? "", employees: d._count.employees, positions: d._count.positions }))} />
    </div>
  );
}
