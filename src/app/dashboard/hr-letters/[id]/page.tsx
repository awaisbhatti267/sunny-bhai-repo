import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Building2, Phone, Mail, Globe, MapPin } from "lucide-react";
import { PrintButton } from "@/components/payroll/PrintButton";
import { getLetterColor, getLetterLabel } from "@/lib/hr-letters";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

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
      select: { name: true, logo: true, email: true, phone: true, address: true, city: true, website: true },
    }),
  ]);

  if (!letter) notFound();

  const companyName = company?.name ?? "WorkNest";
  const ref = `WN-${letter.type.slice(0, 3)}-${id.slice(-6).toUpperCase()}`;

  return (
    <div className="max-w-3xl space-y-4">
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
        <PrintButton />
      </div>

      {/* Printable Letter */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 overflow-hidden print:border-0 print:rounded-none shadow-sm print:shadow-none">
        {/* Company Letterhead */}
        <div className="bg-gradient-to-r from-slate-900 to-blue-900 px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {company?.logo ? (
              <div className="w-14 h-14 bg-white rounded-xl overflow-hidden flex-shrink-0">
                <Image src={company.logo} alt={companyName} width={56} height={56} className="w-full h-full object-contain" unoptimized />
              </div>
            ) : (
              <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <Building2 className="w-7 h-7 text-white" />
              </div>
            )}
            <div>
              <p className="font-bold text-white text-xl leading-tight">{companyName}</p>
              {company?.city && <p className="text-blue-300 text-xs mt-0.5">{company.city}</p>}
              <p className="text-blue-200 text-xs mt-0.5">Human Resources Department</p>
            </div>
          </div>
          <div className="text-right text-xs text-blue-200 space-y-1">
            {company?.phone && (
              <div className="flex items-center gap-1.5 justify-end"><Phone className="w-3 h-3" /><span>{company.phone}</span></div>
            )}
            {company?.email && (
              <div className="flex items-center gap-1.5 justify-end"><Mail className="w-3 h-3" /><span>{company.email}</span></div>
            )}
            {company?.website && (
              <div className="flex items-center gap-1.5 justify-end"><Globe className="w-3 h-3" /><span>{company.website}</span></div>
            )}
            {company?.address && (
              <div className="flex items-center gap-1.5 justify-end"><MapPin className="w-3 h-3" /><span>{company.address}</span></div>
            )}
          </div>
        </div>
        <div className="h-1 bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600" />

        {/* Reference bar */}
        <div className="px-10 py-3 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
          <div>
            <p className="text-xs text-slate-500">Document Reference</p>
            <p className="text-sm font-mono font-semibold text-slate-700">{ref}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Issued Date</p>
            <p className="text-sm font-semibold text-slate-700">{formatDate(letter.issuedAt)}</p>
          </div>
        </div>

        {/* Letter Body */}
        <div className="px-10 py-8">
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-8">{letter.content}</pre>
        </div>

        {/* Signature Block */}
        <div className="px-10 pb-8 grid grid-cols-2 gap-8">
          <div>
            <div className="h-14 border-b border-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">Authorized Signatory</p>
            <p className="text-xs text-slate-500">HR Manager — {companyName}</p>
          </div>
          <div>
            <div className="h-14 border-b border-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">Employee Acknowledgement</p>
            <p className="text-xs text-slate-500">
              {letter.employee.firstName} {letter.employee.lastName} · {letter.employee.empCode}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-10 py-4 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-400">
            This is an officially issued document from {companyName}. Any unauthorized alteration renders it invalid.
          </p>
          {letter.expiryDate && (
            <p className="text-xs text-slate-400 mt-1">Valid until: {formatDate(letter.expiryDate)}</p>
          )}
        </div>
      </div>
    </div>
  );
}
