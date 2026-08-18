import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { formatDateTime, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TicketActions } from "@/components/helpdesk/TicketActions";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { HR_ROLES, hasAnyRole } from "@/lib/rbac";

function statusBadgeClass(status: string) {
  if (status === "IN_PROGRESS") {
    return "bg-amber-100 text-amber-900 ring-2 ring-amber-300";
  }
  if (status === "RESOLVED") {
    return "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300";
  }
  if (status === "CLOSED") {
    return "bg-slate-200 text-slate-700";
  }
  return getStatusColor(status);
}

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await requirePageTenant();

  const ticket = await db.ticket.findFirst({
    where: { id, ...viaEmployee(tenant.companyId) },
    include: {
      employee: { include: { department: true } },
      comments: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!ticket) notFound();

  const isOwner = ticket.employee.userId === tenant.userId;
  const canManage = hasAnyRole(tenant.role, HR_ROLES);
  const inProgress = ticket.status === "IN_PROGRESS";
  const resolved = ticket.status === "RESOLVED";

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3 flex-wrap">
        <Link
          href="/dashboard/helpdesk"
          className="p-2 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-slate-800">{ticket.title}</h1>
          <p className="text-sm text-slate-500">
            Ticket #{id.slice(-6).toUpperCase()} · {ticket.category}
          </p>
        </div>
        <span
          className={`text-xs px-2.5 py-1 rounded-full font-semibold ${statusBadgeClass(ticket.status)}`}
        >
          {ticket.status.replace("_", " ")}
        </span>
        <span
          className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getStatusColor(ticket.priority)}`}
        >
          {ticket.priority}
        </span>
      </div>

      <div
        className={`bg-white rounded-2xl border p-5 ${
          inProgress
            ? "border-amber-300 shadow-[0_0_0_1px_rgba(251,191,36,0.35)] bg-amber-50/40"
            : resolved
              ? "border-emerald-200"
              : "border-slate-200"
        }`}
      >
        {inProgress && (
          <p className="text-xs font-semibold text-amber-800 mb-3 uppercase tracking-wide">
            In progress — being worked on
          </p>
        )}
        {resolved && (
          <p className="text-xs font-semibold text-emerald-700 mb-3 uppercase tracking-wide">
            Resolved
          </p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Raised By</p>
            <p className="text-sm font-medium text-slate-800">
              {ticket.employee.firstName} {ticket.employee.lastName}
            </p>
            <p className="text-xs text-slate-500">
              {ticket.employee.department.name}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Category</p>
            <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
              {ticket.category}
            </span>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Created</p>
            <p className="text-sm text-slate-700">
              {formatDateTime(ticket.createdAt)}
            </p>
          </div>
          {ticket.resolvedAt && (
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Resolved</p>
              <p className="text-sm text-slate-700">
                {formatDateTime(ticket.resolvedAt)}
              </p>
            </div>
          )}
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-2">Description</p>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {ticket.description}
          </p>
        </div>
        {ticket.resolution && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-green-700 mb-1">
              Resolution
            </p>
            <p className="text-sm text-green-800">{ticket.resolution}</p>
          </div>
        )}
      </div>

      <TicketActions
        ticket={{ id: ticket.id, status: ticket.status }}
        isOwner={isOwner}
        canManage={canManage}
      />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 text-sm">
            Comments ({ticket.comments.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {ticket.comments.map((c) => (
            <div key={c.id} className="px-5 py-4">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-700">
                  A
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {formatDateTime(c.createdAt)}
                </span>
              </div>
              <p className="text-sm text-slate-700 ml-8">{c.content}</p>
            </div>
          ))}
          {ticket.comments.length === 0 && (
            <p className="text-sm text-center py-6 text-slate-400">
              No comments yet
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
