import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { formatCurrency } from "@/lib/utils";
import { requirePageTenant, companyTenantWhere, employeeTenantWhere } from "@/lib/tenant";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

const ManpowerPlanForm = dynamic(
  () => import("@/components/manpower/ManpowerPlanForm").then((m) => m.ManpowerPlanForm),
  { loading: () => <div className="h-48 bg-slate-100 rounded-2xl animate-pulse" /> }
);

export async function ManpowerContent() {
  const tenant = await requirePageTenant();
  const co = companyTenantWhere(tenant.companyId);
  const year = new Date().getFullYear();

  const [departments, positions, employees, plans] = await Promise.all([
    db.department.findMany({
      where: co,
      select: {
        id: true,
        name: true,
        code: true,
        // positions count only — headcount comes from groupBy below
        _count: { select: { positions: true } },
      },
    }),
    db.position.findMany({
      where: co,
      select: {
        id: true,
        title: true,
        code: true,
        level: true,
        minSalary: true,
        maxSalary: true,
        departmentId: true,
        department: { select: { name: true } },
        _count: { select: { employees: true } },
      },
      orderBy: { title: "asc" },
      take: 100,
    }),
    db.employee.groupBy({
      by: ["departmentId", "status"],
      where: employeeTenantWhere(tenant.companyId),
      _count: true,
    }),
    db.manpowerPlan.findMany({
      where: { ...co, year },
      select: {
        id: true,
        year: true,
        plannedHeadcount: true,
        notes: true,
        status: true,
        departmentId: true,
        positionId: true,
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
      orderBy: { department: { name: "asc" } },
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Manpower Planning</h1>
        <p className="text-sm text-slate-500 mt-0.5">Plan staffing needs, allocate resources, and support business growth</p>
      </div>

      <ManpowerPlanForm
        departments={departments.map((d) => ({ id: d.id, name: d.name }))}
        positions={positions.map((p) => ({
          id: p.id,
          title: p.title,
          departmentId: p.departmentId,
        }))}
        plans={plans}
      />

      {/* Department Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map(dept => {
          const deptEmployees = employees.filter(e => e.departmentId === dept.id);
          const active = deptEmployees.find(e => e.status === "ACTIVE")?._count ?? 0;
          const total = deptEmployees.reduce((s, e) => s + e._count, 0);
          return (
            <div key={dept.id} className="bg-white border border-slate-200 rounded-xl p-5 hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-800">{dept.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{dept.code}</p>
                </div>
                <span className="text-2xl font-bold text-blue-600">{total}</span>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>Utilization</span>
                  <span>{total}/{dept._count.positions} positions filled</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: dept._count.positions > 0 ? `${(total / dept._count.positions) * 100}%` : "0%" }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="bg-green-50 rounded-lg p-2 text-center">
                  <p className="text-sm font-semibold text-green-700">{active}</p>
                  <p className="text-xs text-green-600">Active</p>
                </div>
                <div className="bg-blue-50 rounded-lg p-2 text-center">
                  <p className="text-sm font-semibold text-blue-700">{dept._count.positions}</p>
                  <p className="text-xs text-blue-600">Positions</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Positions Table */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Position Overview</h2>
        <ResponsiveTable>
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {["Position", "Department", "Level", "Filled / Total", "Salary Range"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {positions.map(pos => (
                <tr key={pos.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{pos.title}</p>
                    <p className="text-xs text-slate-500">{pos.code}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{pos.department.name}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      pos.level === "DIRECTOR" ? "bg-purple-100 text-purple-700" :
                      pos.level === "MANAGER" ? "bg-blue-100 text-blue-700" :
                      pos.level === "LEAD" ? "bg-cyan-100 text-cyan-700" :
                      pos.level === "SENIOR" ? "bg-green-100 text-green-700" :
                      "bg-slate-100 text-slate-600"
                    }`}>{pos.level}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-800">{pos._count.employees}</span>
                    <span className="text-slate-400"> filled</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {pos.minSalary && pos.maxSalary
                      ? `${formatCurrency(pos.minSalary)} – ${formatCurrency(pos.maxSalary)}`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      </div>
    </div>
  );
}
