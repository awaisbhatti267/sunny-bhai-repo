import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

export async function HelpdeskContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; priority?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { status, priority, category } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();

  const where = {
    ...viaEmployee(tenant.companyId),
    AND: [
      status ? { status } : {},
      priority ? { priority } : {},
      category ? { category } : {},
    ],
  };

  const baseWhere = { ...viaEmployee(tenant.companyId) };

  const [tickets, total, statusGroups, highPriority] = await Promise.all([
    db.ticket.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        priority: true,
        status: true,
        createdAt: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.ticket.count({ where }),
    db.ticket.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
    db.ticket.count({
      where: {
        ...baseWhere,
        priority: { in: ["CRITICAL", "HIGH"] },
      },
    }),
  ]);

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));
  const open = countByStatus["OPEN"] ?? 0;
  const inProgress = countByStatus["IN_PROGRESS"] ?? 0;
  const resolved = countByStatus["RESOLVED"] ?? 0;
  const critical = highPriority;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Help Desk Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} tickets found</p>
        </div>
        <Link href="/dashboard/helpdesk/new" className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
          <Plus className="w-4 h-4" />New Ticket
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Open", value: open, cls: "bg-blue-50 border-blue-200 text-blue-700" },
          { label: "In Progress", value: inProgress, cls: "bg-yellow-50 border-yellow-200 text-yellow-700" },
          { label: "Resolved", value: resolved, cls: "bg-green-50 border-green-200 text-green-700" },
          { label: "High Priority", value: critical, cls: "bg-red-50 border-red-200 text-red-700" },
        ].map(s => (
          <div key={s.label} className={`border rounded-xl p-4 ${s.cls}`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-sm mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {["", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map(s => (
          <Link key={s} href={s ? `/dashboard/helpdesk?status=${s}${priority ? `&priority=${priority}` : ""}${category ? `&category=${category}` : ""}` : `/dashboard/helpdesk${priority || category ? `?${[priority ? `priority=${priority}` : "", category ? `category=${category}` : ""].filter(Boolean).join("&")}` : ""}`}
            className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${(status ?? "") === s ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
            {s || "All Status"}
          </Link>
        ))}
        <span className="text-slate-300">|</span>
        {["", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map(p => (
          <Link key={p} href={p ? `/dashboard/helpdesk?priority=${p}${status ? `&status=${status}` : ""}${category ? `&category=${category}` : ""}` : `/dashboard/helpdesk${status || category ? `?${[status ? `status=${status}` : "", category ? `category=${category}` : ""].filter(Boolean).join("&")}` : ""}`}
            className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${(priority ?? "") === p ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
            {p || "All Priority"}
          </Link>
        ))}
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["#", "Title", "Employee", "Category", "Priority", "Status", "Created", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tickets.map((ticket, idx) => (
              <tr
                key={ticket.id}
                className={
                  ticket.status === "IN_PROGRESS"
                    ? "bg-amber-50/70 hover:bg-amber-50"
                    : ticket.status === "RESOLVED"
                      ? "bg-emerald-50/40 hover:bg-emerald-50/70"
                      : "hover:bg-slate-50"
                }
              >
                <td className="px-4 py-3 text-slate-400 text-xs">#{String(pageSkip(page) + idx + 1).padStart(4, "0")}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{ticket.title}</p>
                  <p className="text-xs text-slate-500 truncate max-w-48">{ticket.description}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-slate-700">{ticket.employee.firstName} {ticket.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{ticket.employee.department.name}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{ticket.category}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(ticket.priority)}`}>{ticket.priority}</span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      ticket.status === "IN_PROGRESS"
                        ? "bg-amber-100 text-amber-900 ring-1 ring-amber-300"
                        : ticket.status === "RESOLVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : getStatusColor(ticket.status)
                    }`}
                  >
                    {ticket.status.replace("_", " ")}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(ticket.createdAt)}</td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/helpdesk/${ticket.id}`} className="text-xs text-blue-600 hover:underline">View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tickets.length === 0 && (
          <div className="text-center py-12 text-slate-500">No tickets found</div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/helpdesk"
        page={page}
        total={total}
        params={{ status, priority, category }}
      />
    </div>
  );
}
