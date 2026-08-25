import { AlertForm } from "@/components/alerts/AlertForm";
import { requirePageTenant } from "@/lib/tenant";
import { db } from "@/lib/db";

export default async function NewAlertPage() {
  const tenant = await requirePageTenant();
  const departments = await db.department.findMany({
    where: { companyId: tenant.companyId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Create Alert / Event</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Company events (seminar, floor meet), birthday reminders, and more
        </p>
      </div>
      <AlertForm departments={departments} />
    </div>
  );
}
