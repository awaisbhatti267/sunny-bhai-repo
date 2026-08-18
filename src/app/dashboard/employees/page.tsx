import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { Plus, Search, Filter, Upload } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { getTenant, employeeTenantWhere } from "@/lib/tenant";
import { getCachedDepartments } from "@/lib/org-cache";

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; dept?: string; status?: string; from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { dept, status, from, to } = params;
  const q = params.q?.trim() ?? "";
  const tokens = q.split(/\s+/).filter(Boolean);
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const cid = tenant?.companyId ?? null;
  const empFilter = employeeTenantWhere(cid);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const nameSearch =
    tokens.length > 0
      ? {
          AND: tokens.map((token) => ({
            OR: [
              { firstName: { contains: token, mode: "insensitive" as const } },
              { lastName: { contains: token, mode: "insensitive" as const } },
              { email: { contains: token, mode: "insensitive" as const } },
              { empCode: { contains: token, mode: "insensitive" as const } },
            ],
          })),
        }
      : {};

  const where = {
    AND: [
      empFilter,
      nameSearch,
      dept ? { departmentId: dept } : {},
      status ? { status } : {},
      dr ? { joiningDate: dr } : {},
    ],
  };

  const [employees, total, departments] = await Promise.all([
    db.employee.findMany({
      where,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        empCode: true,
        email: true,
        status: true,
        avatar: true,
        joiningDate: true,
        employmentType: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.employee.count({ where }),
    getCachedDepartments(cid),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-800">Employee Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} employees found</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportCSVButton module="employees" from={from} to={to} />
          <Link
            href="/dashboard/employees/import"
            className="flex items-center gap-1.5 text-sm border border-slate-200 bg-white text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" /> Import
          </Link>
          <Link
            href="/dashboard/employees/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Employee
          </Link>
        </div>
      </div>

      {/* Search + Dept/Status Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
        <form className="flex flex-wrap gap-3 w-full">
          <div className="relative flex-1 min-w-0 sm:min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search by name, code, email..."
              className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select name="dept" defaultValue={dept}
            className="text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select name="status" defaultValue={status}
            className="text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">All Status</option>
            {["ACTIVE", "INACTIVE", "ON_LEAVE", "TERMINATED"].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {/* preserve date params */}
          {from && <input type="hidden" name="from" value={from} />}
          {to   && <input type="hidden" name="to" value={to} />}
          <button type="submit"
            className="flex items-center gap-1.5 text-sm bg-slate-800 text-white rounded-lg px-4 py-2 hover:bg-slate-700">
            <Filter className="w-4 h-4" /> Filter
          </button>
        </form>
      </div>

      {/* Date Range Filter — Joining Date */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Joining Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={{
          ...(q ? { q } : {}),
          ...(dept ? { dept } : {}),
          ...(status ? { status } : {}),
        }} />
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Emp Code", "Name", "Department", "Position", "Type", "Status", "Joining Date", "Actions"].map(h => (
                <th key={h} className={`text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide ${h === "Type" || h === "Joining Date" ? "hidden md:table-cell" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{emp.empCode}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-blue-100 flex items-center justify-center">
                      {emp.avatar
                        ? <Image src={emp.avatar} alt={emp.firstName} width={32} height={32} className="w-full h-full object-cover" />
                        : <span className="text-xs font-semibold text-blue-700">{emp.firstName[0]}{emp.lastName[0]}</span>}
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{emp.firstName} {emp.lastName}</p>
                      <p className="text-xs text-slate-500">{emp.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{emp.department.name}</td>
                <td className="px-4 py-3 text-slate-600">{emp.position.title}</td>
                <td className="px-4 py-3 hidden md:table-cell">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                    {emp.employmentType.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(emp.status)}`}>{emp.status}</span>
                </td>
                <td className="px-4 py-3 text-slate-600 hidden md:table-cell">{formatDate(emp.joiningDate)}</td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/employees/${emp.id}`} className="text-blue-600 hover:underline text-xs mr-3">View</Link>
                  <Link href={`/dashboard/employees/${emp.id}/edit`} className="text-slate-600 hover:underline text-xs">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {employees.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p className="font-medium">No employees found</p>
            <p className="text-sm mt-1">Try adjusting your filters</p>
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/employees"
        page={page}
        total={total}
        params={{ q, dept, status, from, to }}
      />
    </div>
  );
}
