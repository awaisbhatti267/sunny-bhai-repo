import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole, viaEmployee } from "@/lib/tenant";
import { Plus } from "lucide-react";

/* ─── Priority badge ─── */
function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, string> = {
    HIGH:     "border border-red-400 text-red-500",
    MEDIUM:   "border border-[#FFB900] text-[#FFB900]",
    LOW:      "border border-green-500 text-green-600",
    CRITICAL: "border border-red-600 text-red-600 font-bold",
  };
  return (
    <span className={`text-xs px-2.5 py-0.5 rounded-full ${map[priority] ?? "border border-gray-300 text-gray-500"}`}>
      {priority.charAt(0) + priority.slice(1).toLowerCase()}
    </span>
  );
}

/* ─── Status badge ─── */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    OPEN:        "bg-orange-100 text-orange-600",
    IN_PROGRESS: "bg-amber-100 text-amber-700",
    RESOLVED:    "bg-green-100 text-green-700",
    CLOSED:      "bg-gray-100 text-gray-600",
    PENDING:     "bg-amber-100 text-amber-700",
  };
  const label: Record<string, string> = {
    OPEN: "Open", IN_PROGRESS: "Pending", RESOLVED: "Resolved",
    CLOSED: "Closed", PENDING: "Pending",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {label[status] ?? status}
    </span>
  );
}

async function HelpdeskPageContent() {
  const tenant = await requirePageTenant();
  const myId   = isEmployeeRole(tenant.role) ? await getMyEmployeeId() : null;
  const selfScope = myId ? { employeeId: myId } : {};

  const [tickets, statusGroups, priorityGroups] = await Promise.all([
    db.ticket.findMany({
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      select: {
        id: true, title: true, category: true,
        priority: true, status: true, createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.ticket.groupBy({
      by: ["status"],
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      _count: { _all: true },
    }),
    db.ticket.groupBy({
      by: ["priority"],
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      _count: { _all: true },
    }),
  ]);

  const byStatus   = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all]));
  const byPriority = Object.fromEntries(priorityGroups.map((g) => [g.priority, g._count._all]));

  const open       = byStatus["OPEN"]        ?? 0;
  const inProgress = byStatus["IN_PROGRESS"] ?? 0;
  const resolved   = byStatus["RESOLVED"]    ?? 0;
  const highPri    = byPriority["HIGH"]       ?? 0;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Help Desk Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">{tickets.length} tickets found</p>
        </div>
        <Link
          href="/dashboard/helpdesk/new"
          className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-amber-200 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Ticket
        </Link>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Open",          value: open,        sub: "Not Yet Picked Up" },
          { label: "In Progress",   value: inProgress,  sub: "Being Worked On" },
          { label: "Resolved",      value: resolved,    sub: "Last 30 Days" },
          { label: "High Priority", value: highPri,     sub: "Needs Escalation" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-4 flex items-center gap-4">
        <div>
          <p className="text-xs text-gray-400 mb-1">Status</p>
          <div className="relative">
            <select className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 text-sm pr-7 focus:outline-none focus:border-[#FFB900] bg-white">
              <option>All</option>
              <option>Open</option>
              <option>In Progress</option>
              <option>Resolved</option>
              <option>Closed</option>
            </select>
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">▾</span>
          </div>
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-1">Priority</p>
          <div className="relative">
            <select className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 text-sm pr-7 focus:outline-none focus:border-[#FFB900] bg-white">
              <option>All</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
              <option>Critical</option>
            </select>
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">▾</span>
          </div>
        </div>
      </div>

      {/* ── Table ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {["Title","Category","Priority","Created","Status","Action"].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-400 pb-3 pr-4">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {tickets.length === 0 ? (
              <tr><td colSpan={6} className="text-center text-sm text-gray-400 py-8">No tickets yet</td></tr>
            ) : (
              tickets.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50/50">
                  <td className="py-3 pr-4 font-medium text-gray-800 text-xs max-w-[180px]">
                    <p className="line-clamp-2 leading-snug">{t.title}</p>
                  </td>
                  <td className="py-3 pr-4 text-gray-500 text-xs">{t.category ?? "—"}</td>
                  <td className="py-3 pr-4"><PriorityBadge priority={t.priority} /></td>
                  <td className="py-3 pr-4 text-gray-500 text-xs whitespace-nowrap">
                    {new Date(t.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                  <td className="py-3">
                    <Link href={`/dashboard/helpdesk/${t.id}`} className="text-xs text-[#FFB900] hover:underline font-medium">View</Link>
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

export default function NewHelpdeskPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <HelpdeskPageContent />
    </Suspense>
  );
}
