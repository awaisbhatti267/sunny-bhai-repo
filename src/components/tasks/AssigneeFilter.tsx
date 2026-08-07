"use client";
import { useRouter } from "next/navigation";

type Employee = { id: string; firstName: string; lastName: string };

interface Props {
  employees: Employee[];
  value: string;
  from?: string;
  to?: string;
}

export function AssigneeFilter({ employees, value, from, to }: Props) {
  const router = useRouter();
  return (
    <select
      value={value}
      onChange={e => {
        const v = e.target.value;
        const params = new URLSearchParams();
        if (v) params.set("assigneeId", v);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const qs = params.toString();
        router.push(qs ? `/dashboard/tasks?${qs}` : "/dashboard/tasks");
      }}
      className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <option value="">All Members</option>
      {employees.map(e => (
        <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>
      ))}
    </select>
  );
}
