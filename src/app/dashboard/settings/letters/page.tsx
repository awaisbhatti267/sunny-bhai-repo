import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageTenant, companyTenantWhere } from "@/lib/tenant";
import { LetterSettings } from "@/components/settings/LetterSettings";

export default async function LetterSettingsPage() {
  const tenant = await requirePageTenant();

  const [company, templates] = await Promise.all([
    db.company.findUnique({
      where: { id: tenant.companyId },
      select: {
        id: true,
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
    db.letterTemplate.findMany({
      where: { ...companyTenantWhere(tenant.companyId), isBuiltIn: false },
      select: {
        id: true,
        name: true,
        type: true,
        subject: true,
        content: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  if (!company) {
    return (
      <p className="text-sm text-slate-500">No company linked to your account.</p>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-start gap-3">
        <Link
          href="/dashboard/settings"
          className="p-2 hover:bg-slate-100 rounded-lg mt-0.5"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            Letters & certificates
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Import your company letterhead, manage templates, and preview in real time.
            WorkNest built-in letter types stay available as defaults.
          </p>
        </div>
      </div>

      <LetterSettings company={company} templates={templates} />
    </div>
  );
}
