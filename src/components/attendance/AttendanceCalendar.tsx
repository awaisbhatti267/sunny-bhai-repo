"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Calendar, Grid3X3, List, Plus } from "lucide-react";
import { todayLocalKey } from "@/lib/dates";

const ALL_EMPLOYEES = "all";

type Emp = { id: string; firstName: string; lastName: string; empCode: string; department: { name: string } };
type AttRec = { id: string; status: string; checkIn: Date | null; checkOut: Date | null; workHours: number | null; overtime: number | null; notes: string | null; employeeId: string; employee: Emp };

const STATUS_CONFIG: Record<string, { label: string; bg: string; dot: string; text: string }> = {
  PRESENT:        { label: "Present",  bg: "bg-green-100",  dot: "bg-green-500",  text: "text-green-700" },
  ABSENT:         { label: "Absent",   bg: "bg-red-100",    dot: "bg-red-500",    text: "text-red-700" },
  LATE:           { label: "Late",     bg: "bg-yellow-100", dot: "bg-yellow-500", text: "text-yellow-700" },
  HALF_DAY:       { label: "Half Day", bg: "bg-orange-100", dot: "bg-orange-500", text: "text-orange-700" },
  WORK_FROM_HOME: { label: "WFH",      bg: "bg-blue-100",   dot: "bg-blue-500",   text: "text-blue-700" },
  ON_LEAVE:       { label: "On Leave", bg: "bg-purple-100", dot: "bg-purple-500", text: "text-purple-700" },
  HOLIDAY:        { label: "Holiday",  bg: "bg-slate-100",  dot: "bg-slate-400",  text: "text-slate-600" },
};

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export function AttendanceCalendar({
  month, year, employeeId, calMap, employees,
}: {
  month: number; year: number; employeeId: string | null;
  calMap: Record<string, Record<string, AttRec>>;
  employees: Emp[];
}) {
  const router = useRouter();

  const nav = (dir: number) => {
    let m = month + dir, y = year;
    if (m > 12) { m = 1; y++; }
    if (m < 1)  { m = 12; y--; }
    const q = employeeId ? `&employeeId=${employeeId}` : "";
    router.push(`/dashboard/attendance/calendar?month=${m}&year=${y}${q}`);
  };

  const setEmployee = (id: string) => {
    const q = `&employeeId=${id || ALL_EMPLOYEES}`;
    router.push(`/dashboard/attendance/calendar?month=${month}&year=${year}${q}`);
  };

  // Calendar grid
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = todayLocalKey();
  const isAll = !employeeId || employeeId === ALL_EMPLOYEES;

  const filteredEmployees = isAll ? employees : employees.filter(e => e.id === employeeId);

  // Stats for the month
  const allRecs = Object.values(calMap).flatMap(d => Object.values(d));
  const statsFilter = isAll ? allRecs : allRecs.filter(r => r.employeeId === employeeId);
  const statCounts = Object.fromEntries(
    Object.keys(STATUS_CONFIG).map(s => [s, statsFilter.filter(r => r.status === s).length])
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Attendance Calendar</h1>
          <p className="text-sm text-slate-500 mt-0.5">{MONTHS[month-1]} {year} — Monthly Overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/attendance" className="text-sm border border-slate-200 text-slate-600 rounded-lg px-3 py-2 hover:bg-slate-50 flex items-center gap-1.5">
            <List className="w-4 h-4" /> Daily View
          </Link>
          <Link href="/dashboard/attendance/mark" className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Mark
          </Link>
        </div>
      </div>

      {/* Month Nav + Employee Filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
          <button onClick={() => nav(-1)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-800 px-3 min-w-32 text-center">
            {MONTHS[month-1]} {year}
          </span>
          <button onClick={() => nav(1)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <select value={isAll ? ALL_EMPLOYEES : (employeeId ?? ALL_EMPLOYEES)} onChange={e => setEmployee(e.target.value)}
          className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-52">
          <option value={ALL_EMPLOYEES}>All Employees</option>
          {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.department.name})</option>)}
        </select>

        {/* Year quick select */}
        <select value={year} onChange={e => router.push(`/dashboard/attendance/calendar?month=${month}&year=${e.target.value}${employeeId ? `&employeeId=${employeeId}` : `&employeeId=${ALL_EMPLOYEES}`}`)}
          className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          {[2023,2024,2025,2026].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* Legend + Stats */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex flex-wrap gap-3 mb-3">
          {Object.entries(STATUS_CONFIG).map(([s, cfg]) => (
            <div key={s} className="flex items-center gap-1.5 text-xs">
              <span className={`w-3 h-3 rounded-full ${cfg.dot}`} />
              <span className="text-slate-600">{cfg.label}</span>
              {statCounts[s] > 0 && <span className={`font-semibold ${cfg.text}`}>({statCounts[s]})</span>}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs font-semibold text-slate-500 py-2">{d}</div>
          ))}
          {/* Empty cells before first day */}
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`e${i}`} className="h-24 rounded-xl bg-slate-50/50" />
          ))}
          {/* Day cells */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
            const dayRecs = calMap[dateStr] ?? {};
            const isToday = dateStr === today;
            const isWeekend = new Date(year, month-1, day).getDay() === 0 || new Date(year, month-1, day).getDay() === 6;

            // For single employee view
            if (!isAll && employeeId) {
              const rec = dayRecs[employeeId];
              const cfg = rec ? STATUS_CONFIG[rec.status] : null;
              return (
                <div key={day} className={`h-24 rounded-xl border-2 p-2 relative transition-all hover:border-blue-300 cursor-pointer ${
                  isToday ? "border-blue-500 bg-blue-50" :
                  isWeekend ? "border-slate-100 bg-slate-50" :
                  cfg ? `border-transparent ${cfg.bg}` :
                  "border-slate-100 bg-white"
                }`}>
                  <span className={`text-xs font-bold ${isToday ? "text-blue-700" : "text-slate-700"}`}>{day}</span>
                  {rec && (
                    <div className="mt-1">
                      <div className={`text-xs font-semibold ${cfg?.text ?? "text-slate-600"}`}>{cfg?.label ?? rec.status}</div>
                      {rec.workHours && <div className="text-xs text-slate-500">{rec.workHours.toFixed(1)}h</div>}
                      {rec.checkIn && <div className="text-xs text-slate-400">{new Date(rec.checkIn).toLocaleTimeString("en-PK",{hour:"2-digit",minute:"2-digit"})}</div>}
                    </div>
                  )}
                  {!rec && !isWeekend && <div className="mt-2 text-xs text-slate-300">—</div>}
                  {isWeekend && <div className="mt-2 text-xs text-slate-400">Off</div>}
                </div>
              );
            }

            // Multi-employee: show colored dots
            const recEntries = Object.values(dayRecs);
            return (
              <div key={day} className={`h-24 rounded-xl border-2 p-2 relative transition-all hover:border-blue-300 ${
                isToday ? "border-blue-500 bg-blue-50" :
                isWeekend ? "border-slate-100 bg-slate-50" :
                "border-slate-100 bg-white"
              }`}>
                <span className={`text-xs font-bold ${isToday ? "text-blue-700" : "text-slate-700"}`}>{day}</span>
                {recEntries.length > 0 ? (
                  <div className="mt-1 space-y-0.5">
                    {(["PRESENT","LATE","ABSENT","WORK_FROM_HOME","ON_LEAVE"] as const).map(s => {
                      const cnt = recEntries.filter(r => r.status === s).length;
                      if (!cnt) return null;
                      const cfg = STATUS_CONFIG[s];
                      return (
                        <div key={s} className="flex items-center gap-1">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />
                          <span className={`text-xs ${cfg.text} font-medium`}>{cnt}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-slate-300">{isWeekend ? "Off" : "—"}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Employee Summary Table (only in multi-employee view) */}
      {!employeeId && filteredEmployees.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Monthly Summary — {MONTHS[month-1]} {year}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold text-slate-600 whitespace-nowrap">Employee</th>
                  {Object.entries(STATUS_CONFIG).map(([s,cfg]) => (
                    <th key={s} className="px-3 py-2.5 font-semibold text-slate-600">{cfg.label}</th>
                  ))}
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Avg Hours</th>
                  <th className="px-3 py-2.5 font-semibold text-blue-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {employees.slice(0, 20).map(emp => {
                  const empRecs = Object.values(calMap).map(d => d[emp.id]).filter(Boolean);
                  const avgHrs = empRecs.filter(r => r.workHours).reduce((s, r) => s + (r.workHours ?? 0), 0) / (empRecs.filter(r => r.workHours).length || 1);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">
                            {emp.firstName[0]}
                          </div>
                          <div>
                            <p className="font-medium text-slate-800">{emp.firstName} {emp.lastName}</p>
                            <p className="text-slate-400">{emp.department.name}</p>
                          </div>
                        </div>
                      </td>
                      {Object.keys(STATUS_CONFIG).map(s => {
                        const cnt = empRecs.filter(r => r.status === s).length;
                        const cfg = STATUS_CONFIG[s];
                        return (
                          <td key={s} className="px-3 py-2.5 text-center">
                            {cnt > 0 ? <span className={`font-semibold ${cfg.text}`}>{cnt}</span> : <span className="text-slate-300">—</span>}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-center font-medium text-slate-700">{empRecs.length > 0 ? `${avgHrs.toFixed(1)}h` : "—"}</td>
                      <td className="px-3 py-2.5 text-center">
                        <button onClick={() => setEmployee(emp.id)} className="text-blue-600 hover:underline">View</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
