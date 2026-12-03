import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole, viaEmployee } from "@/lib/tenant";
import { Plus } from "lucide-react";

function fmt(v: number) { return `Rs ${Math.round(v).toLocaleString("en-PK")}`; }

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING:  "bg-amber-100 text-amber-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    PAID:     "bg-blue-100 text-blue-700",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

async function TravelPageContent() {
  const tenant = await requirePageTenant();
  const myId   = isEmployeeRole(tenant.role) ? await getMyEmployeeId() : null;
  const selfScope = myId ? { employeeId: myId } : {};

  const [requests, statusGroups] = await Promise.all([
    db.travelRequest.findMany({
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      select: {
        id: true, destination: true, purpose: true,
        departureDate: true, returnDate: true,
        transport: true, estimatedCost: true, status: true,
        employee: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.travelRequest.groupBy({
      by: ["status"],
      where: { ...viaEmployee(tenant.companyId), ...selfScope },
      _count: { _all: true },
      _sum: { estimatedCost: true },
    }),
  ]);

  const byStatus    = Object.fromEntries(statusGroups.map((g) => [g.status, g]));
  const pending     = byStatus["PENDING"]?._count._all ?? 0;
  const approved    = byStatus["APPROVED"]?._count._all ?? 0;
  const totalReqs   = requests.length;
  const totalCost   = statusGroups.reduce((s, g) => s + (g._sum.estimatedCost ?? 0), 0);

  const fmtDate = (d: Date) =>
    new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Travel Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">{totalReqs} requests</p>
        </div>
        <Link
          href="/dashboard/travel/new"
          className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-amber-200 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Request
        </Link>
      </div>

      {/* ── Filter chips + date range ── */}
      <div className="flex items-center gap-2 flex-wrap">
        {["All","Pending","Approved","Rejected","Paid"].map((f) => (
          <button key={f} className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${f === "All" ? "bg-[#FFB900] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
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
          { label: "Pending Claims",  value: pending,        sub: "Awaiting Approval" },
          { label: "Approved",        value: approved,       sub: "Ready To Book" },
          { label: "Total Request",   value: totalReqs,      sub: "This Quarter" },
          { label: "Estimated Cost",  value: fmt(totalCost), sub: "Across All Requests" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Requests table ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              {["Employee","Destination","Purpose","Travel Dates","Transport","Estimated Cost","Status","Action"].map((h) => (
                <th key={h} className="text-left text-xs font-medium text-gray-400 pb-3 pr-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {requests.length === 0 ? (
              <tr><td colSpan={8} className="text-center text-sm text-gray-400 py-8">No travel requests yet</td></tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50/50">
                  <td className="py-3 pr-3 font-medium text-gray-800 text-xs">{r.employee.firstName} {r.employee.lastName}</td>
                  <td className="py-3 pr-3 text-gray-700 text-xs font-medium">{r.destination}</td>
                  <td className="py-3 pr-3 text-gray-500 text-xs max-w-[120px] truncate">{r.purpose ?? "—"}</td>
                  <td className="py-3 pr-3 text-gray-500 text-xs whitespace-nowrap">
                    {fmtDate(r.departureDate)}
                    {r.returnDate ? ` – ${fmtDate(r.returnDate)}` : ""}
                  </td>
                  <td className="py-3 pr-3 text-gray-500 text-xs">{r.transport ?? "—"}</td>
                  <td className="py-3 pr-3 text-gray-700 text-xs font-medium">{r.estimatedCost ? fmt(r.estimatedCost) : "—"}</td>
                  <td className="py-3 pr-3"><StatusBadge status={r.status} /></td>
                  <td className="py-3">
                    <Link href={`/dashboard/travel/${r.id}`} className="text-xs text-[#FFB900] hover:underline font-medium">View</Link>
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

export default function NewTravelPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <TravelPageContent />
    </Suspense>
  );
}
