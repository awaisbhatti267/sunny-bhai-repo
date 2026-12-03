import { Suspense } from "react";
import Link from "next/link";
import { getTenant, getMyEmployeeId, isEmployeeRole } from "@/lib/tenant";
import { db } from "@/lib/db";
import { getCachedLeaveTypes } from "@/lib/org-cache";
import { getLeaveBalancesForTypes } from "@/lib/hr-rules";
import { Calendar, Plus, ChevronRight } from "lucide-react";

/* ─── Status badge ─── */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { text: string; bg: string; border: string }> = {
    PENDING:   { text: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200"  },
    APPROVED:  { text: "text-green-700",  bg: "bg-green-50",  border: "border-green-200"  },
    REJECTED:  { text: "text-red-700",    bg: "bg-red-50",    border: "border-red-200"    },
    CANCELLED: { text: "text-gray-600",   bg: "bg-gray-50",   border: "border-gray-200"   },
  };
  const s = map[status] ?? { text: "text-gray-600", bg: "bg-gray-50", border: "border-gray-200" };
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded text-xs font-medium border ${s.bg} ${s.text} ${s.border}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

/* ─── Progress bar ─── */
function ProgressBar({ pct, color = "#FFB900" }: { pct: number; color?: string }) {
  return (
    <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden mt-2">
      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: color }} />
    </div>
  );
}

/* ─── Main page ─── */
async function LeavePageContent() {
  const tenant = await getTenant();
  const myEmployeeId = await getMyEmployeeId();
  const companyId = tenant?.companyId ?? null;

  if (!myEmployeeId || !companyId) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
        No employee profile linked. Contact HR.
      </div>
    );
  }

  const leaveTypes = await getCachedLeaveTypes(companyId);
  const activeTypes = leaveTypes.filter((t) => t.isActive);

  const [leaves, statusGroups, balMap] = await Promise.all([
    db.leaveRequest.findMany({
      where: { employeeId: myEmployeeId },
      select: {
        id: true,
        status: true,
        fromDate: true,
        toDate: true,
        totalDays: true,
        reason: true,
        createdAt: true,
        leaveType: { select: { name: true } },
      },
      orderBy: { fromDate: "desc" },
      take: 50,
    }),
    db.leaveRequest.groupBy({
      by: ["status"],
      where: { employeeId: myEmployeeId },
      _count: { _all: true },
    }),
    getLeaveBalancesForTypes({
      employeeId: myEmployeeId,
      leaveTypes: activeTypes.map((t) => ({ id: t.id, allowedDays: t.allowedDays, isPaid: t.isPaid })),
      year: new Date().getFullYear(),
    }),
  ]);

  const countByStatus = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
  const pending  = countByStatus["PENDING"]  ?? 0;
  const approved = countByStatus["APPROVED"] ?? 0;
  const rejected = countByStatus["REJECTED"] ?? 0;

  const balances = activeTypes.map((t) => {
    const bal = balMap.get(t.id) ?? { allowed: t.allowedDays, used: 0, remaining: t.allowedDays, pendingReserved: 0 };
    return { type: t, ...bal };
  });

  const fmtDate = (d: Date) =>
    new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Leave</h1>
          <p className="text-sm text-gray-400 mt-0.5">{leaves.length} requests · Your requests only</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/leave/calendar"
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            <Calendar className="w-4 h-4" /> Calendar
          </Link>
          <Link href="/dashboard/leave/new"
            className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm shadow-amber-200 transition-colors">
            <Plus className="w-4 h-4" /> New Request
          </Link>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Pending Approval</p>
          <p className="text-3xl font-bold text-gray-900">{String(pending).padStart(2, "0")}</p>
          <p className="text-xs text-gray-400 mt-1">With Your Manager</p>
        </div>
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Approved</p>
          <p className="text-3xl font-bold text-gray-900">{String(approved).padStart(2, "0")}</p>
          <p className="text-xs text-gray-400 mt-1">This Year</p>
        </div>
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Rejected</p>
          <p className="text-3xl font-bold text-gray-900">{String(rejected).padStart(2, "0")}</p>
          <p className="text-xs text-gray-400 mt-1">With Your Manager</p>
        </div>
      </div>

      {/* ── Leave balance cards ── */}
      {balances.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {balances.map((b) => {
            const pct = b.allowed > 0 ? Math.round((b.remaining / b.allowed) * 100) : 0;
            const barColor = b.remaining > b.allowed * 0.5 ? "#FFB900" : b.remaining > b.allowed * 0.2 ? "#F59E0B" : "#EF4444";
            return (
              <div key={b.type.id} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-semibold text-gray-800">{b.type.name}</p>
                  <p className="text-xs text-gray-400">{b.allowed} / year</p>
                </div>
                <p className="text-xl font-bold text-gray-900">{b.remaining} days left</p>
                <ProgressBar pct={pct} color={barColor} />
                <p className="text-xs text-gray-400 mt-2">{b.used} used this year</p>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Requests table ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-5">
        {/* Filter chips */}
        <div className="flex items-center gap-2 mb-5 flex-wrap">
          {["All", "Pending", "Approved", "Rejected", "Cancelled"].map((f) => (
            <button
              key={f}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                f === "All"
                  ? "bg-[#FFB900] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Leave Type</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">From</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">To</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Days</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Applied</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Status</th>
              <th className="text-right text-xs font-medium text-gray-400 pb-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {leaves.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-sm text-gray-400 py-10">
                  No leave requests yet
                </td>
              </tr>
            ) : (
              leaves.map((leave) => (
                <tr key={leave.id} className="hover:bg-gray-50/50">
                  <td className="py-3 font-medium text-gray-800">{leave.leaveType?.name ?? "—"}</td>
                  <td className="py-3 text-gray-600">{fmtDate(leave.fromDate)}</td>
                  <td className="py-3 text-gray-600">{fmtDate(leave.toDate)}</td>
                  <td className="py-3 text-gray-600">{leave.totalDays}</td>
                  <td className="py-3 text-gray-600">{fmtDate(leave.createdAt)}</td>
                  <td className="py-3"><StatusBadge status={leave.status} /></td>
                  <td className="py-3 text-right">
                    <Link href={`/dashboard/leave`} className="text-xs text-[#FFB900] font-medium hover:underline">
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function NewLeavePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <LeavePageContent />
    </Suspense>
  );
}


