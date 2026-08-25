import dynamic from "next/dynamic";
import Link from "next/link";
import { Building2, Users, Shield } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCompanyForTenant, getTenant, companyTenantWhere } from "@/lib/tenant";
import { getMyProfile } from "@/lib/me-profile";
import { HR_ROLES } from "@/lib/rbac";
import { SettingsTabs } from "@/components/settings/SettingsTabs";
import { redirect } from "next/navigation";

const SettingsForm = dynamic(
  () => import("@/components/settings/SettingsForm").then((m) => m.SettingsForm),
  { loading: () => <div className="h-40 animate-pulse rounded-xl bg-slate-100" /> }
);
const ChangePasswordForm = dynamic(
  () =>
    import("@/components/settings/ChangePasswordForm").then(
      (m) => m.ChangePasswordForm
    ),
  { loading: () => <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> }
);
const NotificationPrefs = dynamic(
  () =>
    import("@/components/settings/NotificationPrefs").then(
      (m) => m.NotificationPrefs
    ),
  { loading: () => <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> }
);

export async function SettingsContent({
  searchParams,
}: {
  searchParams?: Promise<{ forcePassword?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const sp = searchParams ? await searchParams : {};
  const forcePassword =
    sp.forcePassword === "1" || !!session.user.mustChangePassword;

  const tenant = await getTenant();
  const cid = tenant?.companyId ?? null;
  const coFilter = companyTenantWhere(cid);
  const role = session.user.role ?? "";
  const isHr = (HR_ROLES as readonly string[]).includes(role);

  const [profile, company, deptCount, posCount, leaveTypeCount, holidayCount] =
    await Promise.all([
      getMyProfile(session.user.id),
      getCompanyForTenant(cid),
      isHr ? db.department.count({ where: coFilter }) : Promise.resolve(0),
      isHr ? db.position.count({ where: coFilter }) : Promise.resolve(0),
      isHr ? db.leaveType.count({ where: coFilter }) : Promise.resolve(0),
      isHr ? db.holiday.count({ where: coFilter }) : Promise.resolve(0),
    ]);

  if (!profile) redirect("/login");

  const myProfileRequests = profile.employee
    ? await db.profileChangeRequest.findMany({
        where: {
          employeeId: profile.employee.id,
          companyId: cid ?? undefined,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    : [];
  const hasPendingProfileRequest = myProfileRequests.some(
    (r) => r.status === "PENDING"
  );

  const securityPanel = (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Shield className="w-5 h-5 text-sky-700" />
        <h2 className="font-semibold text-slate-800">Security & Access</h2>
      </div>
      {forcePassword && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You signed in with a temporary password. Please set a new password
          before using the rest of the app.
        </div>
      )}
      <div className="space-y-3">
        <div className="bg-slate-50 rounded-xl p-3">
          <p className="text-xs text-slate-500 mb-0.5">Logged in as</p>
          <p className="font-semibold text-slate-800">
            {profile.userName || profile.email}
          </p>
          <p className="text-xs text-slate-500">{profile.email}</p>
          <span className="inline-block mt-1 text-xs bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full font-medium">
            {profile.role.replace(/_/g, " ")}
          </span>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <p className="text-sm font-medium text-slate-700 mb-3">
            Change Password
          </p>
          <ChangePasswordForm />
        </div>
      </div>
    </div>
  );

  const notificationsPanel = <NotificationPrefs />;

  const companyPanel = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-sky-700" />
          <h2 className="font-semibold text-slate-800">
            Company Configuration
          </h2>
        </div>
        {company ? (
          <SettingsForm
            company={{
              id: company.id,
              name: company.name,
              email: company.email,
              currency: company.currency,
              workingHours: company.workingHours,
              timezone: company.timezone,
              industry: company.industry,
              city: company.city ?? "",
              logo: company.logo ?? null,
              primaryColor: company.primaryColor,
              secondaryColor: company.secondaryColor,
            }}
          />
        ) : (
          <p className="text-sm text-slate-500">
            No company linked to your account.
          </p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-emerald-700" />
          <h2 className="font-semibold text-slate-800">HR Configuration</h2>
        </div>
        <div className="space-y-3">
          {[
            {
              label: "Departments",
              count: deptCount,
              href: "/dashboard/settings/departments",
            },
            {
              label: "Positions",
              count: posCount,
              href: "/dashboard/settings/positions",
            },
            {
              label: "Leave Types",
              count: leaveTypeCount,
              href: "/dashboard/settings/leave-types",
            },
            {
              label: "Holidays",
              count: holidayCount,
              href: "/dashboard/settings/holidays",
            },
            {
              label: "Letters & certificates",
              count: "Letterhead + templates",
              href: "/dashboard/settings/letters",
            },
            {
              label: "Payroll settings",
              count: "Schedule · OT · Tax",
              href: "/dashboard/settings/payroll",
            },
            {
              label: "Profile change requests",
              count: "Employee corrections",
              href: "/dashboard/settings/profile-requests",
            },
            {
              label: "Reset employee passwords",
              count: "Temp login passwords",
              href: "/dashboard/settings/passwords",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between p-3 bg-slate-50 rounded-xl"
            >
              <div>
                <p className="text-sm font-medium text-slate-700">
                  {item.label}
                </p>
                <p className="text-xs text-slate-500">
                  {typeof item.count === "number"
                    ? `${item.count} configured`
                    : item.count}
                </p>
              </div>
              <Link
                href={item.href}
                className="text-xs text-sky-700 hover:underline font-medium"
              >
                Manage →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Your profile, security, and company configuration
        </p>
      </div>

      <SettingsTabs
        profile={profile}
        isHr={isHr}
        companyPanel={companyPanel}
        securityPanel={securityPanel}
        notificationsPanel={notificationsPanel}
        hasPendingProfileRequest={hasPendingProfileRequest}
        myProfileRequests={myProfileRequests.map((r) => ({
          id: r.id,
          status: r.status,
          note: r.note,
          reviewNote: r.reviewNote,
          proposedJson: r.proposedJson,
          currentJson: r.currentJson,
          createdAt: r.createdAt.toISOString(),
          employeeId: r.employeeId,
        }))}
      />
    </div>
  );
}
