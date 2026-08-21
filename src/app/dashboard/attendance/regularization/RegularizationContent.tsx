import { db } from "@/lib/db";
import { getTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES, APPROVER_ROLES } from "@/lib/rbac";
import { RegularizationList } from "@/components/attendance/RegularizationList";
import { RegularizationRequestForm } from "@/components/attendance/RegularizationRequestForm";
import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";

const REVIEW_ROLES = [
  ...new Set([...HR_ROLES, ...APPROVER_ROLES, "FINANCE"]),
] as string[];

export async function RegularizationContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const tenant = await getTenant();
  if (!tenant?.companyId) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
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

  const listRows = rows.map((r) => ({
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
  }));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[var(--brand-primary)]">
              <ClipboardList className="h-[18px] w-[18px]" />
            </span>
            Attendance Regularization
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
            {canReview
              ? "Review employee correction requests. Approve to fix attendance for payroll."
              : "Request a correction when presence or gate attendance is incomplete for a genuine reason."}
          </p>
        </div>
        <Link
          href="/dashboard/attendance"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Attendance
        </Link>
      </div>

      {canReview && (
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
          {["PENDING", "APPROVED", "REJECTED", ""].map((s) => {
            const active = (status || "") === s;
            return (
              <Link
                key={s || "all"}
                href={
                  s
                    ? `/dashboard/attendance/regularization?status=${s}`
                    : "/dashboard/attendance/regularization"
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--brand-primary)] text-[var(--brand-on-primary)]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {s || "All"}
              </Link>
            );
          })}
        </div>
      )}

      {canReview ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-800">
              HR requests queue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {rows.length} request{rows.length === 1 ? "" : "s"} shown
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <RegularizationList
              canReview={canReview}
              myEmployeeId={me?.id ?? null}
              rows={listRows}
            />
          </div>
        </section>
      ) : (
        <div className="w-full space-y-5">
          <RegularizationRequestForm />
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-800">
                My requests
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Track status after you submit to HR
              </p>
            </div>
            <div className="p-4 sm:p-5">
              <RegularizationList
                canReview={canReview}
                myEmployeeId={me?.id ?? null}
                rows={listRows}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
