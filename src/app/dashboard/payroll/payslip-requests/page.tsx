import { db } from "@/lib/db";
import { getTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import { PayslipRequestList } from "@/components/payroll/PayslipRequestList";
import Link from "next/link";
import { FileText } from "lucide-react";

const REVIEW_ROLES = [...new Set([...HR_ROLES, ...PAYROLL_ROLES])];

export default async function PayslipRequestsHrPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const tenant = await getTenant();
  if (!tenant?.companyId) {
    return (
      <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
        No company linked.
      </p>
    );
  }

  const dbUser = await db.user.findUnique({
    where: { id: tenant.userId },
    select: { role: true },
  });
  const role = dbUser?.role || tenant.role;
  const canReview = hasAnyRole(role, REVIEW_ROLES);

  if (!canReview) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          Only HR / Finance can review payslip requests.
        </p>
        <Link
          href="/dashboard/my-payslips"
          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
        >
          ← My Payslips
        </Link>
      </div>
    );
  }

  const status = params.status || "PENDING";

  const rows = await db.payslipRequest.findMany({
    where: {
      companyId: tenant.companyId,
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 80,
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          empCode: true,
          email: true,
          department: { select: { name: true } },
        },
      },
    },
  });

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-[var(--brand-primary)]" />
            Payslip Requests
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Approve only when the reason is valid (loan, visa, tax, etc.). Then
            provide official slips from Payroll.
          </p>
        </div>
        <Link
          href="/dashboard/payroll"
          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
        >
          ← Payroll
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["PENDING", "APPROVED", "REJECTED", ""].map((s) => (
          <Link
            key={s || "all"}
            href={
              s
                ? `/dashboard/payroll/payslip-requests?status=${s}`
                : "/dashboard/payroll/payslip-requests"
            }
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${
              (status || "") === s
                ? "bg-[var(--brand-primary)] text-[var(--brand-on-primary)] border-transparent"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {s || "All"}
          </Link>
        ))}
      </div>

      <PayslipRequestList
        canReview
        rows={rows.map((r) => ({
          id: r.id,
          monthCount: r.monthCount,
          reasonType: r.reasonType,
          reasonText: r.reasonText,
          status: r.status,
          reviewNote: r.reviewNote,
          createdAt: r.createdAt.toISOString(),
          employeeId: r.employeeId,
          employee: r.employee,
        }))}
      />
    </div>
  );
}
