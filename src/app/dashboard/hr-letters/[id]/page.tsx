import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/payroll/PrintButton";
import { getLetterColor, getLetterLabel } from "@/lib/hr-letters";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { LetterDocument } from "@/components/hr-letters/LetterDocument";

export default async function HRLetterDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();

  const [letter, company] = await Promise.all([
    db.hRLetter.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
      include: { employee: { include: { department: true, position: true } } },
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

  if (!letter) notFound();

  const companyName = company?.name ?? "WorkNest";
  const ref = `WN-${letter.type.slice(0, 3)}-${id.slice(-6).toUpperCase()}`;

  return (
    <div className="max-w-3xl space-y-4 print:max-w-none print:space-y-0">
      <div className="flex items-center gap-3 print:hidden">
        <Link href="/dashboard/hr-letters" className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">{letter.subject}</h1>
          <p className="text-sm text-slate-500">
            {letter.employee.firstName} {letter.employee.lastName} · Issued {formatDate(letter.issuedAt)}
          </p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getLetterColor(letter.type)}`}>
          {getLetterLabel(letter.type)}
        </span>
        <PrintButton title={letter.subject} />
      </div>

      <LetterDocument
        company={{
          name: companyName,
          logo: company?.logo,
          email: company?.email,
          phone: company?.phone,
          address: company?.address,
          city: company?.city,
          website: company?.website,
          useCustomLetterhead: company?.useCustomLetterhead,
          letterheadHeaderUrl: company?.letterheadHeaderUrl,
          letterheadFooterUrl: company?.letterheadFooterUrl,
        }}
        content={letter.content}
        meta={{
          ref,
          issuedLabel: formatDate(letter.issuedAt),
          employeeLabel: `${letter.employee.firstName} ${letter.employee.lastName} · ${letter.employee.empCode}`,
          companyName,
          expiryLabel: letter.expiryDate ? formatDate(letter.expiryDate) : null,
          showSignatures: true,
        }}
      />
    </div>
  );
}
