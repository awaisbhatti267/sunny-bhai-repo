import { db } from "@/lib/db";
import { requirePageTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { canReviewProfileRequest } from "@/lib/profile-change-request";
import { redirect } from "next/navigation";
import { ProfileChangeRequestList } from "@/components/settings/ProfileChangeRequestList";
import { UserRoundPen } from "lucide-react";

export async function ProfileRequestsContent() {
  const tenant = await requirePageTenant();
  if (!hasAnyRole(tenant.role, HR_ROLES)) {
    redirect("/dashboard/settings");
  }
  if (!tenant.companyId) {
    return (
      <p className="text-sm text-slate-500">No company linked to your account.</p>
    );
  }

  const requests = await db.profileChangeRequest.findMany({
    where: { companyId: tenant.companyId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          empCode: true,
          email: true,
          department: { select: { name: true } },
          user: { select: { role: true } },
        },
      },
    },
  });

  const visible = requests.filter((r) =>
    canReviewProfileRequest(tenant.role, r.employee.user?.role ?? "EMPLOYEE")
  );

  const pending = visible.filter((r) => r.status === "PENDING").length;
  const isSuper = tenant.role === "SUPER_ADMIN";

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <UserRoundPen className="w-5 h-5 text-[var(--brand-primary)]" />
          Profile change requests
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {pending} pending ·{" "}
          {isSuper
            ? "Employees → HR; HR staff → you (Super Admin)."
            : "Employee requests for your review. HR staff requests go to Super Admin."}
        </p>
      </div>

      <ProfileChangeRequestList
        canReview
        viewerRole={tenant.role}
        rows={visible.map((r) => ({
          id: r.id,
          status: r.status,
          note: r.note,
          reviewNote: r.reviewNote,
          proposedJson: r.proposedJson,
          currentJson: r.currentJson,
          createdAt: r.createdAt.toISOString(),
          employeeId: r.employeeId,
          requesterRole: r.employee.user?.role ?? "EMPLOYEE",
          employee: r.employee,
        }))}
      />
    </div>
  );
}
