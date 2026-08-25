"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { todayLocalKey, toLocalDateKey } from "@/lib/dates";

type Leave = {
  id: string; fromDate: Date; toDate: Date; totalDays: number;
  status: string; reason: string;
  employee: { firstName: string; lastName: string; department: { name: string } };
  leaveType: { name: string };
};

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const DEPT_COLORS = [
  "bg-blue-200 text-blue-800", "bg-purple-200 text-purple-800",
  "bg-green-200 text-green-800", "bg-orange-200 text-orange-800",
  "bg-pink-200 text-pink-800", "bg-cyan-200 text-cyan-800",
  "bg-yellow-200 text-yellow-800", "bg-red-200 text-red-800",
];

function datesInRange(from: Date, to: Date): string[] {
  const dates: string[] = [];
  const cur = new Date(from);
  cur.setHours(0,0,0,0);
  const end = new Date(to);
  end.setHours(23,59,59,999);
  while (cur <= end) {
    dates.push(toLocalDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export function LeaveCalendar({ month, year, leaves }: { month: number; year: number; leaves: Leave[] }) {
  const router = useRouter();
  const today = todayLocalKey();

  const nav = (dir: number) => {
    let m = month + dir, y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1)  { m = 12; y--; }
    router.push(`/dashboard/leave/calendar?month=${m}&year=${y}`);
  };

  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  // Build leave map: dateStr -> Leave[]
  const leaveMap: Record<string, Leave[]> = {};
  const deptColorMap: Record<string, string> = {};
  let colorIdx = 0;

  for (const leave of leaves) {
    const dates = datesInRange(new Date(leave.fromDate), new Date(leave.toDate));
    const dept = leave.employee.department.name;
    if (!deptColorMap[dept]) { deptColorMap[dept] = DEPT_COLORS[colorIdx++ % DEPT_COLORS.length]; }
    for (const d of dates) {
      const [y2, m2] = d.split("-").map(Number);
      if (y2 === year && m2 === month) {
        if (!leaveMap[d]) leaveMap[d] = [];
        leaveMap[d].push(leave);
      }
    }
  }

  // Unique employees on leave this month
  const onLeaveEmps = new Set(leaves.map(l => `${l.employee.firstName} ${l.employee.lastName}`));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Leave Calendar</h1>
          <p className="text-sm text-slate-500 mt-0.5">{MONTHS[month-1]} {year} — {onLeaveEmps.size} employees on approved leave</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/leave" className="text-sm border border-slate-200 text-slate-600 rounded-lg px-3 py-2 hover:bg-slate-50">List View</Link>
          <Link href="/dashboard/leave/new" className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Request
          </Link>
        </div>
      </div>

      {/* Month nav */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
          <button onClick={() => nav(-1)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-800 px-4 min-w-36 text-center">{MONTHS[month-1]} {year}</span>
          <button onClick={() => nav(1)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <select value={year} onChange={e => router.push(`/dashboard/leave/calendar?month=${month}&year=${e.target.value}`)}
          className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          {[2023,2024,2025,2026].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Calendar grid */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs font-semibold text-slate-500 py-2">{d}</div>
          ))}
          {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} className="min-h-28 rounded-xl bg-slate-50/40" />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
            const dayLeaves = leaveMap[dateStr] ?? [];
            const isToday = dateStr === today;
            const isWeekend = new Date(year, month-1, day).getDay() === 0 || new Date(year, month-1, day).getDay() === 6;

            return (
              <div key={day} className={`min-h-28 rounded-xl border-2 p-2 transition-all ${
                isToday ? "border-blue-500 bg-blue-50/50" :
                isWeekend ? "border-slate-100 bg-slate-50/60" :
                dayLeaves.length > 0 ? "border-orange-200 bg-orange-50/30" :
                "border-slate-100 bg-white"
              }`}>
                <span className={`text-xs font-bold block mb-1 ${isToday ? "text-blue-700" : isWeekend ? "text-slate-400" : "text-slate-700"}`}>{day}</span>
                <div className="space-y-0.5">
                  {dayLeaves.slice(0, 3).map((leave, idx) => {
                    const dept = leave.employee.department.name;
                    const colorCls = deptColorMap[dept] ?? "bg-slate-200 text-slate-700";
                    return (
                      <div key={`${leave.id}-${idx}`} className={`text-xs px-1.5 py-0.5 rounded-md font-medium truncate ${colorCls}`} title={`${leave.employee.firstName} ${leave.employee.lastName} — ${leave.leaveType.name}`}>
                        {leave.employee.firstName} {leave.employee.lastName[0]}.
                      </div>
                    );
                  })}
                  {dayLeaves.length > 3 && (
                    <div className="text-xs text-slate-400 pl-1">+{dayLeaves.length - 3} more</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Employees on leave list */}
      {leaves.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Approved Leaves — {MONTHS[month-1]} {year}</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {["Employee", "Department", "Leave Type", "From", "To", "Days"].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {leaves.map(leave => (
                <tr key={leave.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${deptColorMap[leave.employee.department.name] ?? "bg-blue-100 text-blue-700"}`}>
                        {leave.employee.firstName[0]}
                      </div>
                      <span className="font-medium text-slate-800">{leave.employee.firstName} {leave.employee.lastName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{leave.employee.department.name}</td>
                  <td className="px-4 py-3 text-slate-600">{leave.leaveType.name}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(leave.fromDate).toLocaleDateString("en-PK",{month:"short",day:"numeric"})}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(leave.toDate).toLocaleDateString("en-PK",{month:"short",day:"numeric"})}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{leave.totalDays}d</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {leaves.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <div className="text-4xl mb-3">📅</div>
          <p className="font-medium">No approved leaves in {MONTHS[month-1]} {year}</p>
          <p className="text-sm text-slate-400 mt-1">All employees are present this month</p>
        </div>
      )}
    </div>
  );
}
