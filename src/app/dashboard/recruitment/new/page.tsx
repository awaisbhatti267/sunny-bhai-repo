import { db } from "@/lib/db";
import { JobPostingForm } from "@/components/recruitment/JobPostingForm";
import { requirePageTenant, companyTenantWhere } from "@/lib/tenant";

export default async function NewJobPage() {
  const tenant = await requirePageTenant();
  const departments = await db.department.findMany({
    where: { isActive: true, ...companyTenantWhere(tenant.companyId) },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Post New Job</h1>
        <p className="text-sm text-slate-500 mt-0.5">Create a job opening to attract top talent</p>
      </div>
      <JobPostingForm departments={departments} />
    </div>
  );
}
