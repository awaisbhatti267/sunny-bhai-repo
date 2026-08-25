import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTenant, companyTenantWhere } from "@/lib/tenant";

const PositionManager = dynamic(
  () =>
    import("@/components/settings/PositionManager").then((m) => m.PositionManager),
  { loading: () => <div className="h-48 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function PositionsPage() {
  const tenant = await getTenant();
  const co = companyTenantWhere(tenant?.companyId ?? null);
  const [positions, departments] = await Promise.all([
    db.position.findMany({
      where: co,
      include: { department: true, _count: { select: { employees: true } } },
      orderBy: { title: "asc" },
    }),
    db.department.findMany({ where: co, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/settings" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Positions</h1>
          <p className="text-sm text-slate-500">{positions.length} positions configured</p>
        </div>
      </div>
      <PositionManager
        positions={positions.map(p => ({ id: p.id, title: p.title, code: p.code, level: p.level, departmentId: p.departmentId, departmentName: p.department.name, employees: p._count.employees, minSalary: p.minSalary, maxSalary: p.maxSalary }))}
        departments={departments}
      />
    </div>
  );
}
