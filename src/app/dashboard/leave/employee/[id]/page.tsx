import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LeaveApprovalButton } from "@/components/leave/LeaveApprovalButton";
import { getTenant } from "@/lib/tenant";
import { hasAnyRole, APPROVER_ROLES } from "@/lib/rbac";
import { notFound } from "next/navigation";

export default async function EmployeeLeaveDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: employeeId } = await params;
  const tenant = await getTenant();

  // Fetch employee details
  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
  });

  if (!employee || employee.id !== employeeId) {
    notFound();
  }

  // Fetch all leave requests for this employee
  const leaves = await db.leaveRequest.findMany({
    where: {
      employeeId: employee.id,
      employee: { companyId: tenant?.companyId },
    },
    select: {
      id: true,
      status: true,
      fromDate: true,
      toDate: true,
      totalDays: true,
      reason: true,
      leaveType: { select: { name: true, isPaid: true } },
    },
    orderBy: { fromDate: "desc" },
  });

  const canApprove = hasAnyRole(tenant?.role, APPROVER_ROLES);

  return (
    <div className="space-y-5">
      {/* Header with back button */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/dashboard/leave"
          className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Leave Management
        </Link>
      </div>

      {/* Employee Info Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {employee.firstName} {employee.lastName}
            </h1>
            <div className="mt-2 space-y-1">
              <p className="text-sm text-slate-600">
                <span className="font-medium">Employee Code:</span> {employee.empCode}
              </p>
              <p className="text-sm text-slate-600">
                <span className="font-medium">Department:</span> {employee.department.name}
              </p>
              <p className="text-sm text-slate-600">
                <span className="font-medium">Position:</span> {employee.position.title}
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-blue-600">{leaves.length}</div>
            <p className="text-sm text-slate-600 mt-1">Total Leave Requests</p>
          </div>
        </div>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          {
            label: "Pending Approval",
            count: leaves.filter((l) => l.status === "PENDING").length,
            color: "border-yellow-200 bg-yellow-50",
          },
          {
            label: "Approved",
            count: leaves.filter((l) => l.status === "APPROVED").length,
            color: "border-green-200 bg-green-50",
          },
          {
            label: "Rejected",
            count: leaves.filter((l) => l.status === "REJECTED").length,
            color: "border-red-200 bg-red-50",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`rounded-xl border p-4 ${stat.color}`}
          >
            <p className="text-2xl font-bold text-slate-800">{stat.count}</p>
            <p className="text-sm text-slate-600 mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Leave Details Cards */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800">
            All Leave Requests
          </h2>
        </div>

        <div className="divide-y divide-slate-200">
          {leaves.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              No leave requests found for this employee
            </div>
          ) : (
            leaves.map((leave) => (
              <div key={leave.id} className="p-4 hover:bg-slate-50 transition-colors">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* Leave Type */}
                  <div className="md:col-span-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      Leave Type
                    </p>
                    <p className="text-sm font-medium text-slate-800 mt-1">
                      {leave.leaveType.name}
                    </p>
                  </div>

                  {/* Date Range */}
                  <div className="md:col-span-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      From
                    </p>
                    <p className="text-sm text-slate-800 mt-1">
                      {formatDate(leave.fromDate)}
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      To
                    </p>
                    <p className="text-sm text-slate-800 mt-1">
                      {formatDate(leave.toDate)}
                    </p>
                  </div>

                  {/* Days */}
                  <div className="md:col-span-1">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      Days
                    </p>
                    <p className="text-sm font-bold text-slate-800 mt-1">
                      {leave.totalDays}
                    </p>
                  </div>

                  {/* Status */}
                  <div className="md:col-span-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      Status
                    </p>
                    <p className="mt-1">
                      <span
                        className={`text-xs px-2 py-1 rounded-full font-medium ${getStatusColor(
                          leave.status
                        )}`}
                      >
                        {leave.status}
                      </span>
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="md:col-span-1">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      Action
                    </p>
                    <div className="mt-1">
                      <LeaveApprovalButton
                        leaveId={leave.id}
                        status={leave.status}
                        leaveTypeIsPaid={leave.leaveType.isPaid}
                        canApprove={canApprove}
                        canCancel={false}
                        canDelete={canApprove}
                      />
                    </div>
                  </div>
                </div>

                {/* Reason - Full Width Below */}
                {leave.reason && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                      Reason
                    </p>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed whitespace-pre-wrap break-words">
                      {leave.reason}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
