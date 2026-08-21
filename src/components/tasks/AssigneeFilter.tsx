"use client";
import { useRouter } from "next/navigation";

type Employee = { id: string; firstName: string; lastName: string };

interface Props {
  employees: Employee[];
  value: string;
  from?: string;
  to?: string;
  /** Preserve admin navigator / other query keys */
  extraParams?: Record<string, string>;
}

export function AssigneeFilter({
  employees,
  value,
  from,
  to,
  extraParams = {},
}: Props) {
  const router = useRouter();
  return (
    <select
      value={value}
      onChange={(e) => {
        const v = e.target.value;
        const params = new URLSearchParams();
        for (const [k, val] of Object.entries(extraParams)) {
          if (val && k !== "assigneeId") params.set(k, val);
        }
        if (v) {
          params.set("assigneeId", v);
          params.set("view", "employee");
        } else if (extraParams.view && extraParams.view !== "employee") {
          params.set("view", extraParams.view);
        }
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const qs = params.toString();
        router.push(qs ? `/dashboard/tasks?${qs}` : "/dashboard/tasks");
      }}
      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <option value="">All Members</option>
      {employees.map((e) => (
        <option key={e.id} value={e.id}>
          {e.firstName} {e.lastName}
        </option>
      ))}
    </select>
  );
}
