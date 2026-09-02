"use client";

import { X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

export function SelectedEmployeePanel({
  employee,
  month,
  year,
  stats,
}: {
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    empCode: string;
    department?: { name: string };
    avatar?: string;
  };
  month: number;
  year: number;
  stats?: {
    basicSalary: number;
    allowances: number;
    overtime: number;
    deductions: number;
    tax: number;
    netPay: number;
    status?: string;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleClearSelection = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("employeeId");
    params.set("page", "1");
    router.push(`/dashboard/payroll?${params.toString()}`);
  };

  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-40 h-40 bg-blue-100 rounded-full opacity-30 -mr-20 -mt-20"></div>
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-100 rounded-full opacity-30 -ml-16 -mb-16"></div>

      {/* Content */}
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
              <span className="text-white text-lg font-bold">
                {employee.firstName[0]}
                {employee.lastName[0]}
              </span>
            </div>

            {/* Employee Info */}
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                {employee.firstName} {employee.lastName}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                <span className="font-semibold text-slate-700">{employee.empCode}</span>
                {employee.department && (
                  <>
                    {" · "}
                    <span>{employee.department.name}</span>
                  </>
                )}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {MONTHS[month - 1]} {year}
              </p>
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={handleClearSelection}
            className="text-slate-400 hover:text-slate-600 hover:bg-white/50 rounded-lg p-2 transition-colors"
            title="Clear selection"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              {
                label: "Basic Salary",
                value: stats.basicSalary,
                color: "from-blue-500 to-blue-600",
              },
              {
                label: "Allowances",
                value: stats.allowances,
                color: "from-green-500 to-green-600",
              },
              {
                label: "Overtime",
                value: stats.overtime,
                color: "from-emerald-500 to-emerald-600",
              },
              {
                label: "Deductions",
                value: stats.deductions,
                color: "from-red-500 to-red-600",
              },
              {
                label: "Tax",
                value: stats.tax,
                color: "from-orange-500 to-orange-600",
              },
              {
                label: "Net Pay",
                value: stats.netPay,
                color: "from-indigo-500 to-indigo-600",
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`bg-gradient-to-br ${item.color} text-white rounded-xl p-3 shadow-sm`}
              >
                <p className="text-xs font-medium opacity-90">{item.label}</p>
                <p className="text-lg font-bold mt-1">
                  Rs{" "}
                  {typeof item.value === "number"
                    ? item.value.toLocaleString("en-PK", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      })
                    : item.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
