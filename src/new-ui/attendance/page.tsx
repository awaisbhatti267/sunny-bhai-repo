import { Suspense } from "react";
import Link from "next/link";
import { getTenant, getMyEmployeeId, getCompanyForTenant } from "@/lib/tenant";
import { findTodayOrOpenAttendance } from "@/lib/attendance-today";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { db } from "@/lib/db";
import { displayHoursFromPunch } from "@/lib/utils";
import { ClockButton } from "./ClockButton";
import { Calendar, Clock, Search, Download, ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";

/* ─── Status badge matching Figma ─── */
function AttendanceBadge({ status }: { status: string }) {
  const map: Record<string, { dot: string; text: string; bg: string; label: string }> = {
    PRESENT:        { dot: "bg-green-500",  text: "text-green-700",  bg: "bg-green-50",  label: "Present"  },
    LATE:           { dot: "bg-red-500",    text: "text-red-700",    bg: "bg-red-50",    label: "Late"     },
    ABSENT:         { dot: "bg-red-500",    text: "text-red-700",    bg: "bg-red-50",    label: "Absent"   },
    ON_LEAVE:       { dot: "bg-blue-500",   text: "text-blue-700",   bg: "bg-blue-50",   label: "On Leave" },
    WORK_FROM_HOME: { dot: "bg-blue-500",   text: "text-blue-700",   bg: "bg-blue-50",   label: "WFH"      },
    HALF_DAY:       { dot: "bg-amber-500",  text: "text-amber-700",  bg: "bg-amber-50",  label: "Half Day" },
    HOLIDAY:        { dot: "bg-purple-500", text: "text-purple-700", bg: "bg-purple-50", label: "Holiday"  },
  };
  const s = map[status] ?? { dot: "bg-gray-400", text: "text-gray-600", bg: "bg-gray-50", label: status };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

/* ─── Format time for display ─── */
function fmtTime(dt: Date | null | undefined): string {
  if (!dt) return "-------";
  return new Date(dt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function fmtDate(dt: Date): string {
  return new Date(dt).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/* ─── Main page content ─── */
async function AttendancePageContent() {
  const tenant = await getTenant();
  const myEmployeeId = await getMyEmployeeId();
  const companyId = tenant?.companyId ?? null;

  if (!myEmployeeId || !companyId) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
        No employee profile linked to your account. Contact HR.
      </div>
    );
  }

  const company = await getCompanyForTenant(companyId);
  const timeZone = resolveCompanyTimezone(company?.timezone);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const monthLabel = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayLabel = now.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const [todayRec, monthRecords, leaveAgg] = await Promise.all([
    findTodayOrOpenAttendance(myEmployeeId, timeZone),
    db.attendance.findMany({
      where: { employeeId: myEmployeeId, date: { gte: monthStart, lte: monthEnd } },
      select: { id: true, date: true, status: true, checkIn: true, checkOut: true, workHours: true, spanHours: true, activeHours: true },
      orderBy: { date: "desc" },
      take: 40,
    }),
    db.leaveRequest.aggregate({
      where: { employeeId: myEmployeeId, status: "APPROVED", fromDate: { lte: monthEnd }, toDate: { gte: monthStart } },
      _sum: { totalDays: true },
    }),
  ]);

  const present  = monthRecords.filter(r => ["PRESENT", "WORK_FROM_HOME", "LATE"].includes(r.status)).length;
  const absent   = monthRecords.filter(r => r.status === "ABSENT").length;
  const late     = monthRecords.filter(r => r.status === "LATE").length;
  const leaveDays = leaveAgg._sum?.totalDays ?? 0;

  const isClockedIn  = !!(todayRec?.checkIn && !todayRec?.checkOut);
  const checkInTime  = todayRec?.checkIn  ? fmtTime(todayRec.checkIn)  : "——";
  const checkOutTime = todayRec?.checkOut ? fmtTime(todayRec.checkOut) : "——";
  const workHrsDisplay = todayRec
    ? displayHoursFromPunch(todayRec.checkIn, todayRec.checkOut, todayRec.spanHours, todayRec.workHours, todayRec.activeHours)
    : "——";

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Attendance</h1>
          <p className="text-sm text-gray-400 mt-0.5">View and manage your attendance records.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            <Calendar className="w-4 h-4" />
            {monthLabel}
          </button>
          <button className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* ── Today + Summary ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Today's Attendance card */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-0.5">Today&apos;s Attendance</h2>
          <p className="text-xs text-gray-400 mb-5">{todayLabel}</p>

          {/* Stats row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-[10px] text-gray-400">Status</p>
                <p className="text-sm font-semibold text-gray-800">
                  {isClockedIn ? "Working" : (todayRec?.status ?? "Not Marked")}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-[10px] text-gray-400">Clock In</p>
                <p className="text-sm font-semibold text-gray-800">{checkInTime}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-[10px] text-gray-400">Clock Out</p>
                <p className="text-sm font-semibold text-gray-800">{checkOutTime}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-[10px] text-gray-400">Working Hrs</p>
                <p className="text-sm font-semibold text-gray-800">{workHrsDisplay}</p>
              </div>
            </div>
          </div>

          {/* Working hours today (shown when clocked in) */}
          {isClockedIn && (
            <div className="mb-4">
              <p className="text-xs text-gray-400">Working hours today</p>
              <p className="text-sm font-semibold text-gray-800">{workHrsDisplay}</p>
            </div>
          )}

          {/* Clock In/Out button — real backend */}
          <ClockButton
            employeeId={myEmployeeId}
            isClockedIn={isClockedIn}
            sessionDate={todayRec?.date ? todayRec.date.toISOString().slice(0, 10) : null}
            checkIn={todayRec?.checkIn?.toISOString() ?? null}
            currentStatus={todayRec?.status ?? null}
          />
        </div>

        {/* Summary card */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-0.5">Summary</h2>
          <p className="text-xs text-gray-400 mb-5">This Month</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-xl bg-gray-50">
              <p className="text-2xl font-bold text-[#FFB900]">{present}</p>
              <p className="text-xs text-gray-500 mt-0.5">Present</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50">
              <p className="text-2xl font-bold text-red-500">{absent}</p>
              <p className="text-xs text-gray-500 mt-0.5">Absent</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50">
              <p className="text-2xl font-bold text-gray-700">{late}</p>
              <p className="text-xs text-gray-500 mt-0.5">Late</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50">
              <p className="text-2xl font-bold text-gray-700">{leaveDays}</p>
              <p className="text-xs text-gray-500 mt-0.5">Leave</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Attendance History ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <h2 className="font-semibold text-gray-800">Attendance History</h2>
            {/* Filter chips */}
            <div className="flex items-center gap-1">
              {["All", "Present", "Late", "Leave"].map((f) => (
                <button
                  key={f}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    f === "All"
                      ? "bg-[#FFB900] text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search date"
              className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] bg-gray-50"
            />
          </div>
        </div>

        {/* Table */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Date</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Check in</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Check Out</th>
              <th className="text-left text-xs font-medium text-gray-400 pb-3">Working Hours</th>
              <th className="text-right text-xs font-medium text-gray-400 pb-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {monthRecords.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center text-sm text-gray-400 py-10">
                  No attendance records this month yet
                </td>
              </tr>
            ) : (
              monthRecords.map((r) => {
                const hours = displayHoursFromPunch(r.checkIn, r.checkOut, r.spanHours, r.workHours, r.activeHours);
                return (
                  <tr key={r.id} className="hover:bg-gray-50/50">
                    <td className="py-3 font-medium text-gray-800">{fmtDate(r.date)}</td>
                    <td className="py-3 text-gray-600">{r.checkIn ? fmtTime(r.checkIn) : "-------"}</td>
                    <td className="py-3 text-gray-600">{r.checkOut ? fmtTime(r.checkOut) : "--------"}</td>
                    <td className="py-3 text-gray-600">{r.checkOut ? hours : "--------"}</td>
                    <td className="py-3 text-right">
                      <AttendanceBadge status={r.status} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-400">Showing {monthRecords.length} of {monthRecords.length}</p>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40" disabled>
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-40" disabled>
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Request correction link */}
      <div className="flex justify-end">
        <Link
          href="/dashboard/attendance/regularization"
          className="text-xs text-[#FFB900] hover:underline font-medium"
        >
          Attendance incomplete? Request correction →
        </Link>
      </div>
    </div>
  );
}

export default function NewAttendancePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <AttendancePageContent />
    </Suspense>
  );
}


