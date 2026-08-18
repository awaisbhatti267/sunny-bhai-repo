import { db } from "@/lib/db";
import { requirePageTenant } from "@/lib/tenant";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { ProfileChangeRequestList } from "@/components/settings/ProfileChangeRequestList";
import { UserRoundPen } from "lucide-react";

export default async function ProfileRequestsPage() {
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
        },
      },
    },
  });

  const pending = requests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <UserRoundPen className="w-5 h-5 text-[var(--brand-primary)]" />
          Profile change requests
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {pending} pending · Approve applies new details to the employee
          profile (avatar stays separate).
        </p>
      </div>

      <ProfileChangeRequestList
        canReview
        rows={requests.map((r) => ({
          id: r.id,
          status: r.status,
          note: r.note,
          reviewNote: r.reviewNote,
          proposedJson: r.proposedJson,
          currentJson: r.currentJson,
          createdAt: r.createdAt.toISOString(),
          employeeId: r.employeeId,
          employee: r.employee,
        }))}
      />
    </div>
  );
}
