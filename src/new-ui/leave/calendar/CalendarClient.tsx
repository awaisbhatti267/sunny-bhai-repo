"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, List } from "lucide-react";

type Leave = {
  id: string;
  fromDate: string;
  toDate: string;
  status: string;
  employee: { firstName: string; lastName: string };
  leaveType: { name: string } | null;
};

interface Props {
  month: number;
  year: number;
  leaves: Leave[];
}

const DAYS = ["MON", "TUE", "WED", "THURS", "FRI", "SAT", "SUN"];
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

/* Color per leave type */
function leaveColor(typeName: string): string {
  const n = typeName.toLowerCase();
  if (n.includes("annual") || n.includes("vacation")) return "bg-[#FFB900] text-white";
  if (n.includes("casual")) return "bg-green-500 text-white";
  if (n.includes("sick") || n.includes("medical")) return "bg-red-500 text-white";
  if (n.includes("maternity") || n.includes("paternity")) return "bg-purple-500 text-white";
  return "bg-blue-500 text-white";
}

/* Legend dot color */
function legendColor(typeName: string): string {
  const n = typeName.toLowerCase();
  if (n.includes("annual") || n.includes("vacation")) return "bg-[#FFB900]";
  if (n.includes("casual")) return "bg-green-500";
  if (n.includes("sick") || n.includes("medical")) return "bg-red-500";
  return "bg-blue-500";
}

export function LeaveCalendarClient({ month, year, leaves }: Props) {
  const router = useRouter();

  const prevMonth = month === 1 ? { m: 12, y: year - 1 } : { m: month - 1, y: year };
  const nextMonth = month === 12 ? { m: 1, y: year + 1 } : { m: month + 1, y: year };

  /* Build calendar grid */
  const firstDay = new Date(year, month - 1, 1);
  /* Monday=0 offset */
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;
  const daysInMonth = new Date(year, month, 0).getDate();

  /* Map leaves to dates */
  const leaveMap: Record<number, Leave[]> = {};
  leaves.forEach((l) => {
    const from = new Date(l.fromDate);
    const to = new Date(l.toDate);
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() === year && d.getMonth() + 1 === month) {
        const day = d.getDate();
        if (!leaveMap[day]) leaveMap[day] = [];
        leaveMap[day].push(l);
      }
    }
  });

  /* Unique leave types for legend */
  const uniqueTypes = [...new Set(leaves.map((l) => l.leaveType?.name ?? "Leave"))];

  /* Total employees on leave this month */
  const uniqueEmployees = new Set(leaves.map((l) => `${l.employee.firstName} ${l.employee.lastName}`)).size;

  /* Build grid cells */
  const cells: (number | null)[] = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Leave Calendar</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {MONTH_NAMES[month - 1]} {year} · {uniqueEmployees} employee{uniqueEmployees !== 1 ? "s" : ""} on approved leave
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/leave"
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            <List className="w-4 h-4" />
            List View
          </Link>
          <Link
            href="/dashboard/leave/new"
            className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm shadow-amber-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Request
          </Link>
        </div>
      </div>

      {/* ── Calendar card ── */}
      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">

        {/* Month nav + legend */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`/dashboard/leave/calendar?month=${prevMonth.m}&year=${prevMonth.y}`)}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-semibold text-gray-800">
              {MONTH_NAMES[month - 1]} {year}
            </h2>
            <button
              onClick={() => router.push(`/dashboard/leave/calendar?month=${nextMonth.m}&year=${nextMonth.y}`)}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {/* Legend */}
          <div className="flex items-center gap-4">
            {uniqueTypes.slice(0, 4).map((t) => (
              <div key={t} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${legendColor(t)}`} />
                <span className="text-xs text-gray-600">{t}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-gray-100">
          {DAYS.map((d) => (
            <div key={d} className="py-2.5 text-center text-xs font-semibold text-gray-500 bg-amber-50/40">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar weeks */}
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b border-gray-100 last:border-0">
            {week.map((day, di) => {
              const isWeekend = di >= 5;
              const dayLeaves = day ? (leaveMap[day] ?? []) : [];
              return (
                <div
                  key={di}
                  className={`min-h-[80px] p-2 border-r border-gray-100 last:border-0 ${
                    !day ? "bg-gray-50/30" : isWeekend ? "bg-gray-50/50" : "bg-white"
                  }`}
                >
                  {day && (
                    <>
                      <span className={`text-sm font-medium ${isWeekend ? "text-gray-400" : "text-gray-700"}`}>
                        {day}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {dayLeaves.slice(0, 2).map((l, i) => (
                          <div
                            key={i}
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full truncate max-w-full ${leaveColor(l.leaveType?.name ?? "")}`}
                            title={`${l.employee.firstName} · ${l.leaveType?.name}`}
                          >
                            {l.employee.firstName}.{l.leaveType?.name.slice(0, 6)}
                          </div>
                        ))}
                        {dayLeaves.length > 2 && (
                          <div className="text-[10px] text-gray-400">+{dayLeaves.length - 2} more</div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}


