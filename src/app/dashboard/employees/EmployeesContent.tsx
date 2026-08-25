import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { Plus, Upload } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import {
  PaginationBar,
  PAGE_SIZE,
  parsePageParam,
  pageSkip,
} from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { EmployeesFilterBar } from "@/components/employees/EmployeesFilterBar";
import { getTenant, employeeTenantWhere } from "@/lib/tenant";
import { getCachedDepartments } from "@/lib/org-cache";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";

const HIDDEN_FOR_NON_HR = ["INACTIVE", "TERMINATED"] as const;
const BOTTOM_STATUSES = ["INACTIVE", "TERMINATED"] as const;

export async function EmployeesContent({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    dept?: string;
    status?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const { dept, from, to } = params;
  let status = params.status;
  const q = params.q?.trim() ?? "";
  const tokens = q.split(/\s+/).filter(Boolean);
  const page = parsePageParam(params.page);
  const skip = pageSkip(page);
  const tenant = await getTenant();
  const cid = tenant?.companyId ?? null;
  const empFilter = employeeTenantWhere(cid);
  const canSeeInactive = hasAnyRole(tenant?.role, HR_ROLES);

  // Non-HR (Dept Head / Finance / Recruiter): never list inactive/terminated
  if (
    !canSeeInactive &&
    status &&
    (HIDDEN_FOR_NON_HR as readonly string[]).includes(status)
  ) {
    status = undefined;
  }

  const dr =
    from || to
      ? {
          gte: from ? new Date(from) : new Date("2000-01-01"),
          lte: to
            ? (() => {
                const d = new Date(to);
                d.setHours(23, 59, 59, 999);
                return d;
              })()
            : new Date(),
        }
      : undefined;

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

  const baseAnd = [
    empFilter,
    nameSearch,
    dept ? { departmentId: dept } : {},
    dr ? { joiningDate: dr } : {},
  ];

  const select = {
    id: true,
    firstName: true,
    lastName: true,
    empCode: true,
    email: true,
    status: true,
    avatar: true,
    joiningDate: true,
    employmentType: true,
    createdAt: true,
    department: { select: { name: true } },
    position: { select: { title: true } },
  } as const;

  let employees: {
    id: string;
    firstName: string;
    lastName: string;
    empCode: string;
    email: string;
    status: string;
    avatar: string | null;
    joiningDate: Date;
    employmentType: string;
    createdAt: Date;
    department: { name: string };
    position: { title: string };
  }[];
  let total: number;

  // Explicit status filter (HR may pick INACTIVE)
  if (status) {
    const where = { AND: [...baseAnd, { status }] };
    [employees, total] = await Promise.all([
      db.employee.findMany({
        where,
        select,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip,
      }),
      db.employee.count({ where }),
    ]);
  } else if (!canSeeInactive) {
    // Active workforce only for non-HR viewers
    const where = {
      AND: [...baseAnd, { status: { notIn: [...HIDDEN_FOR_NON_HR] } }],
    };
    [employees, total] = await Promise.all([
      db.employee.findMany({
        where,
        select,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip,
      }),
      db.employee.count({ where }),
    ]);
  } else {
    // HR/Admin: active first, inactive/terminated pushed to the bottom
    const whereActive = {
      AND: [...baseAnd, { status: { notIn: [...BOTTOM_STATUSES] } }],
    };
    const whereInactive = {
      AND: [...baseAnd, { status: { in: [...BOTTOM_STATUSES] } }],
    };

    const [activeCount, inactiveCount] = await Promise.all([
      db.employee.count({ where: whereActive }),
      db.employee.count({ where: whereInactive }),
    ]);
    total = activeCount + inactiveCount;

    if (skip + PAGE_SIZE <= activeCount) {
      employees = await db.employee.findMany({
        where: whereActive,
        select,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip,
      });
    } else if (skip >= activeCount) {
      employees = await db.employee.findMany({
        where: whereInactive,
        select,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: skip - activeCount,
      });
    } else {
      const activeTake = activeCount - skip;
      const [activeRows, inactiveRows] = await Promise.all([
        db.employee.findMany({
          where: whereActive,
          select,
          orderBy: { createdAt: "desc" },
          take: activeTake,
          skip,
        }),
        db.employee.findMany({
          where: whereInactive,
          select,
          orderBy: { createdAt: "desc" },
          take: PAGE_SIZE - activeTake,
          skip: 0,
        }),
      ]);
      employees = [...activeRows, ...inactiveRows];
    }
  }

  const departments = await getCachedDepartments(cid);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-800">Employee Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} employees found
            {canSeeInactive
              ? " · Inactive shown at the bottom"
              : " · Active only"}
          </p>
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

      <Suspense fallback={<div className="h-16 bg-slate-100 rounded-xl animate-pulse" />}>
        <EmployeesFilterBar
          departments={departments}
          initialQ={q}
          initialDept={dept}
          initialStatus={status}
          from={from}
          to={to}
          canSeeInactive={canSeeInactive}
        />
      </Suspense>

      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Joining Date Range:</span>
        <DateRangeFilter
          from={from}
          to={to}
          extraParams={{
            ...(q ? { q } : {}),
            ...(dept ? { dept } : {}),
            ...(status ? { status } : {}),
          }}
        />
      </div>

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {[
                "Emp Code",
                "Name",
                "Department",
                "Position",
                "Type",
                "Status",
                "Joining Date",
                "Actions",
              ].map((h) => (
                <th
                  key={h}
                  className={`text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide ${h === "Type" || h === "Joining Date" ? "hidden md:table-cell" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((emp) => {
              const isInactive =
                emp.status === "INACTIVE" || emp.status === "TERMINATED";
              return (
                <tr
                  key={emp.id}
                  className={`hover:bg-slate-50 transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_52px] ${
                    isInactive ? "bg-slate-50/80 opacity-70" : ""
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {emp.empCode}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 bg-blue-100 flex items-center justify-center">
                        {emp.avatar ? (
                          <Image
                            src={emp.avatar}
                            alt={emp.firstName}
                            width={32}
                            height={32}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-semibold text-blue-700">
                            {emp.firstName[0]}
                            {emp.lastName[0]}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-slate-800">
                          {emp.firstName} {emp.lastName}
                        </p>
                        <p className="text-xs text-slate-500">{emp.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {emp.department.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {emp.position.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                    {emp.employmentType.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(emp.status)}`}
                    >
                      {emp.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">
                    {formatDate(emp.joiningDate)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/employees/${emp.id}`}
                      className="text-blue-600 hover:underline text-xs mr-3"
                    >
                      View
                    </Link>
                    <Link
                      href={`/dashboard/employees/${emp.id}/edit`}
                      className="text-slate-600 hover:underline text-xs"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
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
