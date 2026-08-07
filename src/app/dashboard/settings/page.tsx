import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { Building2, Users, Shield, Bell } from "lucide-react";
import { SettingsForm } from "@/components/settings/SettingsForm";
import { ChangePasswordForm } from "@/components/settings/ChangePasswordForm";
import { NotificationPrefs } from "@/components/settings/NotificationPrefs";
import { getCompanyForTenant, getTenant, companyTenantWhere } from "@/lib/tenant";
import Link from "next/link";

export default async function SettingsPage() {
  const session = await auth();
  const tenant = await getTenant();
  const cid = tenant?.companyId ?? null;
  const coFilter = companyTenantWhere(cid);

  const [deptCount, posCount, leaveTypeCount, holidayCount, user] = await Promise.all([
    db.department.count({ where: coFilter }),
    db.position.count({ where: coFilter }),
    db.leaveType.count({ where: coFilter }),
    db.holiday.count({ where: coFilter }),
    db.user.findUnique({ where: { id: session?.user?.id }, select: { id: true, email: true, role: true, name: true } }),
  ]);

  const company = await getCompanyForTenant(cid);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Manage your WorkNest configuration</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Settings — functional */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-blue-600" />
            <h2 className="font-semibold text-slate-800">Company Configuration</h2>
          </div>
          {company
            ? <SettingsForm company={{
                id: company.id, name: company.name, email: company.email,
                currency: company.currency, workingHours: company.workingHours,
                timezone: company.timezone, industry: company.industry, city: company.city ?? "",
                logo: company.logo ?? null,
              }} />
            : <p className="text-sm text-slate-500">No company linked to your account.</p>
          }
        </div>

        {/* HR Configuration */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-green-600" />
            <h2 className="font-semibold text-slate-800">HR Configuration</h2>
          </div>
          <div className="space-y-3">
            {[
              { label: "Departments", count: deptCount, href: "/dashboard/settings/departments" },
              { label: "Positions", count: posCount, href: "/dashboard/settings/positions" },
              { label: "Leave Types", count: leaveTypeCount, href: "/dashboard/settings/leave-types" },
              { label: "Holidays", count: holidayCount, href: "/dashboard/settings/holidays" },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-medium text-slate-700">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.count} configured</p>
                </div>
                <Link href={item.href} className="text-xs text-blue-600 hover:underline font-medium">Manage →</Link>
              </div>
            ))}
          </div>
        </div>

        {/* Security */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-purple-600" />
            <h2 className="font-semibold text-slate-800">Security & Access</h2>
          </div>
          <div className="space-y-3">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-0.5">Logged in as</p>
              <p className="font-semibold text-slate-800">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <span className="inline-block mt-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">{user?.role}</span>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <p className="text-sm font-medium text-slate-700 mb-3">Change Password</p>
              <ChangePasswordForm />
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-orange-600" />
            <h2 className="font-semibold text-slate-800">Notification Preferences</h2>
          </div>
          <NotificationPrefs />
        </div>
      </div>
    </div>
  );
}
