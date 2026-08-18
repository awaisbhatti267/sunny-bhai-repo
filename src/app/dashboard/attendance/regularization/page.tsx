import { db } from "@/lib/db";
import { getTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES, APPROVER_ROLES } from "@/lib/rbac";
import { RegularizationList } from "@/components/attendance/RegularizationList";
import { RegularizationRequestForm } from "@/components/attendance/RegularizationRequestForm";
import Link from "next/link";
import { ClipboardList } from "lucide-react";

/** Who can Approve / Reject regularization (DB role, not stale JWT alone). */
const REVIEW_ROLES = [
  ...new Set([...HR_ROLES, ...APPROVER_ROLES, "FINANCE"]),
] as string[];

export default async function RegularizationPage({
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

  // Prefer live DB role so Approve buttons show correctly after role/login changes
  const dbUser = await db.user.findUnique({
    where: { id: tenant.userId },
    select: { role: true },
  });
  const role = dbUser?.role || tenant.role;
  const canReview = hasAnyRole(role, REVIEW_ROLES);

  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });

  const status = params.status || (canReview ? "PENDING" : undefined);

  const rows = await db.attendanceRegularizationRequest.findMany({
    where: {
      companyId: tenant.companyId,
      ...(status ? { status } : {}),
      ...(canReview
        ? {}
        : me
          ? { employeeId: me.id }
          : { employeeId: "__none__" }),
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
            <ClipboardList className="w-5 h-5 text-[var(--brand-primary)]" />
            Attendance Regularization
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {canReview
              ? "Review employee correction requests. Approve to fix attendance for payroll."
              : "Request a correction when presence/gate attendance is incomplete for a genuine reason."}
          </p>
        </div>
        <Link
          href="/dashboard/attendance"
          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
        >
          ← Attendance
        </Link>
      </div>

      {canReview && (
        <div className="flex flex-wrap gap-1.5">
          {["PENDING", "APPROVED", "REJECTED", ""].map((s) => (
            <Link
              key={s || "all"}
              href={
                s
                  ? `/dashboard/attendance/regularization?status=${s}`
                  : "/dashboard/attendance/regularization"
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
      )}

      {!canReview && <RegularizationRequestForm />}

      <div>
        <h2 className="text-sm font-semibold text-slate-800 mb-3">
          {canReview ? "HR requests queue" : "My requests"}
        </h2>
        <RegularizationList
          canReview={canReview}
          myEmployeeId={me?.id ?? null}
          rows={rows.map((r) => ({
            id: r.id,
            date: r.date.toISOString(),
            reasonType: r.reasonType,
            reasonText: r.reasonText,
            requestedCheckIn: r.requestedCheckIn,
            requestedCheckOut: r.requestedCheckOut,
            creditHours: r.creditHours,
            applyTo: r.applyTo,
            attachmentUrls: r.attachmentUrls,
            status: r.status,
            reviewNote: r.reviewNote,
            createdAt: r.createdAt.toISOString(),
            employeeId: r.employeeId,
            employee: r.employee,
          }))}
        />
      </div>
    </div>
  );
}
