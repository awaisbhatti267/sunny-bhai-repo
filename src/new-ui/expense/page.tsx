import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole, viaEmployee } from "@/lib/tenant";
import { Plus } from "lucide-react";

function fmt(v: number) {
  return `Rs ${Math.round(v).toLocaleString("en-PK")}`;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING:  "bg-amber-100 text-amber-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    PAID:     "bg-blue-100 text-blue-700",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-0.5 rounded ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function CategoryLabel(raw: string) {
  const map: Record<string, string> = {
    TRAVEL: "Travel", FOOD: "Food", MEDICAL: "Medical",
    ACCOMMODATION: "Accommodation", COMMUNICATION: "Communication",
    SOFTWARE: "Software", MEALS: "Meals & Entertainment",
    ENTERTAINMENT: "Meals & Entertainment", OTHER: "Other",
  };
  return map[raw] ?? raw.charAt(0) + raw.slice(1).toLowerCase();
}

async function ExpensePageContent() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myId = employeeView ? await getMyEmployeeId() : null;

  const selfScope = myId ? { employeeId: myId } : {};

  const [claims, statusGroups, categoryGroups] = await Promise.all([
    db.expenseClaim.findMany({
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      select: {
        id: true, category: true, title: true,
        amount: true, claimDate: true, status: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.expenseClaim.groupBy({
      by: ["status"],
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    db.expenseClaim.groupBy({
      by: ["category"],
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      _count: { _all: true },
      _sum: { amount: true },
    }),
  ]);

  const byStatus    = Object.fromEntries(statusGroups.map((g) => [g.status, g]));
  const pending     = byStatus["PENDING"]?._count._all ?? 0;
  const approved    = byStatus["APPROVED"]?._count._all ?? 0;
  const totalPaid   = byStatus["PAID"]?._sum.amount ?? 0;
  const totalClaims = claims.length;

  /* Category totals for right panel */
  const topCategories = [...categoryGroups]
    .sort((a, b) => (b._sum.amount ?? 0) - (a._sum.amount ?? 0))
    .slice(0, 4);

  const maxCatAmt = Math.max(...topCategories.map((c) => c._sum.amount ?? 0), 1);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Expense Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">{totalClaims} claims</p>
        </div>
        <Link
          href="/dashboard/expense/new"
          className="flex items-center gap-2 bg-[#D10056] hover:bg-[#b0004a] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> New Claim
        </Link>
      </div>

      {/* ── Filter chips + date range ── */}
      <div className="flex items-center gap-2 flex-wrap">
        {["All","Pending","Approved","Rejected","Paid"].map((f) => (
          <button key={f} className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${f === "All" ? "bg-[#D10056] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {f}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <input type="date" className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none" />
          <span>to</span>
          <input type="date" className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none" />
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Pending Claims",  value: pending,                  sub: "Awaiting Approval" },
          { label: "Approved",        value: approved,                 sub: "This Month" },
          { label: "Total Paid",      value: fmt(totalPaid),           sub: "Reimbursed To Date" },
          { label: "Total Claims",    value: totalClaims,              sub: "All Statuses" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Claims table + Goals/Category panel ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Claims table */}
        <div className="lg:col-span-3 bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Claims</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {["Category","Title","Amount","Claim Date","Status","Action"].map((h) => (
                  <th key={h} className="text-left text-xs font-medium text-gray-400 pb-3 pr-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {claims.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-sm text-gray-400 py-8">No claims yet</td></tr>
              ) : (
                claims.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50/50">
                    <td className="py-3 pr-3 font-medium text-gray-800 text-xs">{CategoryLabel(c.category)}</td>
                    <td className="py-3 pr-3 text-gray-500 text-xs max-w-[120px] truncate">{c.title}</td>
                    <td className="py-3 pr-3 text-gray-700 text-xs font-medium">{fmt(c.amount)}</td>
                    <td className="py-3 pr-3 text-gray-500 text-xs">
                      {new Date(c.claimDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="py-3 pr-3"><StatusBadge status={c.status} /></td>
                    <td className="py-3">
                      <Link href={`/dashboard/expense/${c.id}`} className="text-xs text-[#D10056] hover:underline font-medium">View</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Category breakdown panel */}
        <div className="lg:col-span-2 bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Goals</h2>
          {topCategories.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">No data yet</p>
          ) : (
            <div className="space-y-4">
              {topCategories.map((c) => {
                const pct = Math.round(((c._sum.amount ?? 0) / maxCatAmt) * 100);
                return (
                  <div key={c.category}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-700">{CategoryLabel(c.category)}</span>
                      <span className="text-sm font-medium text-gray-500">{fmt(c._sum.amount ?? 0)}</span>
                    </div>
                    <div className="text-xs text-gray-400 mb-1">{c._count._all} claim{c._count._all !== 1 ? "s" : ""}</div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#FFB900] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NewExpensePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <ExpensePageContent />
    </Suspense>
  );
}
