import { Suspense } from "react";
import Link from "next/link";
import { getTenant, getMyEmployeeId } from "@/lib/tenant";
import { db } from "@/lib/db";
import { RegForm } from "./RegForm";
import { Plus } from "lucide-react";

/* ─── Status badge ─── */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { dot: string; text: string; bg: string }> = {
    PENDING:   { dot: "bg-amber-400",  text: "text-amber-700",  bg: "bg-amber-50"  },
    APPROVED:  { dot: "bg-green-500",  text: "text-green-700",  bg: "bg-green-50"  },
    REJECTED:  { dot: "bg-red-500",    text: "text-red-700",    bg: "bg-red-50"    },
    CANCELLED: { dot: "bg-gray-400",   text: "text-gray-600",   bg: "bg-gray-100"  },
  };
  const s = map[status] ?? { dot: "bg-gray-400", text: "text-gray-600", bg: "bg-gray-100" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

/* ─── Page content ─── */
async function RegularizationContent() {
  const tenant = await getTenant();
  const myEmployeeId = await getMyEmployeeId();

  if (!myEmployeeId || !tenant?.companyId) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
        No employee profile linked. Contact HR.
      </div>
    );
  }

  const rows = await db.attendanceRegularizationRequest.findMany({
    where: { employeeId: myEmployeeId, companyId: tenant.companyId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      date: true,
      reasonType: true,
      requestedCheckIn: true,
      requestedCheckOut: true,
      status: true,
      createdAt: true,
      reviewNote: true,
    },
  });

  /* Human-readable reason label */
  const reasonLabel: Record<string, string> = {
    SYSTEM_ISSUE:      "System slow",
    SEMINAR:           "Seminar / training",
    OFFICIAL_DUTY:     "Official duty",
    MANAGER_DIRECTED:  "Manager directed",
    MISSED_PUNCH:      "Missed clock-out",
    OTHER:             "Other",
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Attendance Fixes</h1>
          <p className="text-sm text-gray-400 mt-0.5">Request corrections to your attendance records.</p>
        </div>
        <a
          href="#request-form"
          className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-amber-200 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Request Attendance Fix
        </a>
      </div>

      {/* ── Requests table ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Request</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Date</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Issue</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Requested Time</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Submitted</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Status</th>
              <th className="text-right text-xs font-medium text-gray-400 pb-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-sm text-gray-400 py-10">
                  No requests yet
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={r.id} className="hover:bg-gray-50/50">
                  <td className="py-3 font-medium text-gray-800">
                    AF-{String(rows.length - i).padStart(3, "0")}
                  </td>
                  <td className="py-3 text-gray-600">
                    {new Date(r.date).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="py-3 text-gray-600">{reasonLabel[r.reasonType] ?? r.reasonType}</td>
                  <td className="py-3 text-gray-600">
                    {r.requestedCheckIn ?? "——"}
                    {r.requestedCheckOut ? ` – ${r.requestedCheckOut}` : ""}
                  </td>
                  <td className="py-3 text-gray-600">
                    {new Date(r.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                  </td>
                  <td className="py-3"><StatusBadge status={r.status} /></td>
                  <td className="py-3 text-right">
                    <span className="text-xs text-[#FFB900] font-medium cursor-pointer hover:underline">View</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Request form ── */}
      <div id="request-form" className="bg-white rounded-xl border border-gray-100 p-5">
        <h2 className="font-semibold text-gray-800 mb-1">Attendance Regularization</h2>
        <p className="text-sm text-gray-400 mb-5">Request a correction when your attendance is incomplete for a genuine reason.</p>
        <RegForm />
      </div>
    </div>
  );
}

export default function NewRegularizationPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <RegularizationContent />
    </Suspense>
  );
}


