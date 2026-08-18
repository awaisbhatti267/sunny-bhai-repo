import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTenant, companyTenantWhere } from "@/lib/tenant";

const LeaveTypeManager = dynamic(
  () =>
    import("@/components/settings/LeaveTypeManager").then((m) => m.LeaveTypeManager),
  { loading: () => <div className="h-48 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function LeaveTypesPage() {
  const tenant = await getTenant();
  const leaveTypes = await db.leaveType.findMany({
    where: companyTenantWhere(tenant?.companyId ?? null),
    include: { _count: { select: { leaveRequests: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/settings" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">Leave Types</h1>
          <p className="text-sm text-slate-500">{leaveTypes.length} types defined</p>
        </div>
      </div>
      <LeaveTypeManager leaveTypes={leaveTypes.map(lt => ({
        id: lt.id, name: lt.name, description: lt.description ?? "",
        daysAllowed: lt.allowedDays, isPaid: lt.isPaid, requests: lt._count.leaveRequests,
      }))} />
    </div>
  );
}
