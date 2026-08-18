import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageTenant, companyTenantWhere } from "@/lib/tenant";

const HolidayManager = dynamic(
  () =>
    import("@/components/settings/HolidayManager").then((m) => m.HolidayManager),
  { loading: () => <div className="h-48 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function HolidaysSettingsPage() {
  const tenant = await requirePageTenant();
  const holidays = await db.holiday.findMany({
    where: companyTenantWhere(tenant.companyId),
    orderBy: { date: "asc" },
  });

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/settings"
          className="p-2 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Company Holidays</h1>
          <p className="text-sm text-slate-500">
            {holidays.length} holiday{holidays.length === 1 ? "" : "s"} configured
          </p>
        </div>
      </div>
      <HolidayManager
        holidays={holidays.map((h) => ({
          id: h.id,
          name: h.name,
          date: h.date,
          isRecurring: h.isRecurring,
        }))}
      />
    </div>
  );
}
