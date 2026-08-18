import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { LETTER_TYPES } from "@/lib/hr-letters";
import { requirePageTenant, employeeTenantWhere, companyTenantWhere } from "@/lib/tenant";

const HRLetterForm = dynamic(
  () => import("@/components/hr-letters/HRLetterForm").then((m) => m.HRLetterForm),
  { loading: () => <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" /> }
);

export default async function NewHRLetterPage() {
  const tenant = await requirePageTenant();
  const [employees, savedTemplates, company] = await Promise.all([
    db.employee.findMany({
      where: employeeTenantWhere(tenant.companyId),
      select: {
        id: true,
        firstName: true,
        lastName: true,
        empCode: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: { firstName: "asc" },
    }),
    db.letterTemplate.findMany({
      where: companyTenantWhere(tenant.companyId),
      select: { id: true, name: true, type: true, subject: true, content: true },
      orderBy: { createdAt: "desc" },
    }),
    db.company.findUnique({
      where: { id: tenant.companyId },
      select: {
        name: true,
        logo: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        website: true,
        letterheadHeaderUrl: true,
        letterheadFooterUrl: true,
        useCustomLetterhead: true,
      },
    }),
  ]);

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Create HR Letter / Certificate</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {LETTER_TYPES.length} built-in templates — company letterhead/templates override when configured in Settings
        </p>
      </div>
      <HRLetterForm
        employees={employees}
        savedTemplates={savedTemplates}
        company={company ?? undefined}
      />
    </div>
  );
}
