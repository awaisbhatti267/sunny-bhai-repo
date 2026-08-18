import Image from "next/image";
import { Building2, Phone, Mail, Globe, MapPin } from "lucide-react";

export type LetterCompanyBrand = {
  name: string;
  logo?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  website?: string | null;
  useCustomLetterhead?: boolean;
  letterheadHeaderUrl?: string | null;
  letterheadFooterUrl?: string | null;
};

type Meta = {
  ref?: string;
  issuedLabel?: string;
  employeeLabel?: string;
  companyName?: string;
  expiryLabel?: string | null;
  footerNote?: string;
  showSignatures?: boolean;
};

type Props = {
  company: LetterCompanyBrand;
  content: string;
  meta?: Meta;
  compact?: boolean;
};

/** Shared letter chrome — WorkNest default OR company-imported letterhead. */
export function LetterDocument({ company, content, meta, compact }: Props) {
  const companyName = company.name || "WorkNest";
  const useCustom =
    !!company.useCustomLetterhead && !!company.letterheadHeaderUrl;
  const showSignatures = meta?.showSignatures !== false;
  const padX = compact ? "px-6" : "px-10 print:px-6";
  const padY = compact ? "py-5" : "py-8 print:py-4";

  return (
    <div className="print-document bg-white rounded-2xl border-2 border-slate-200 overflow-hidden print:border-0 print:rounded-none shadow-sm print:shadow-none">
      {useCustom ? (
        <div className="w-full bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={company.letterheadHeaderUrl!}
            alt={`${companyName} letterhead`}
            className="w-full h-auto object-contain object-top"
          />
        </div>
      ) : (
        <>
          <div className="print-letterhead bg-gradient-to-r from-slate-900 to-blue-900 px-8 py-5 print:px-6 print:py-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
              {company.logo ? (
                <div className="w-14 h-14 print:w-10 print:h-10 bg-white rounded-xl overflow-hidden flex-shrink-0">
                  <Image
                    src={company.logo}
                    alt={companyName}
                    width={56}
                    height={56}
                    className="w-full h-full object-contain"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="w-14 h-14 print:w-10 print:h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-7 h-7 print:w-5 print:h-5 text-white" />
                </div>
              )}
              <div>
                <p className="font-bold text-white text-xl print:text-base leading-tight">
                  {companyName}
                </p>
                {company.city && (
                  <p className="text-blue-300 text-xs mt-0.5 print:text-[10px]">
                    {company.city}
                  </p>
                )}
                <p className="text-blue-200 text-xs mt-0.5 print:text-[10px]">
                  Human Resources Department
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-blue-200 space-y-1 print:text-[10px] print:space-y-0.5">
              {company.phone && (
                <div className="flex items-center gap-1.5 justify-end">
                  <Phone className="w-3 h-3" />
                  <span>{company.phone}</span>
                </div>
              )}
              {company.email && (
                <div className="flex items-center gap-1.5 justify-end">
                  <Mail className="w-3 h-3" />
                  <span>{company.email}</span>
                </div>
              )}
              {company.website && (
                <div className="flex items-center gap-1.5 justify-end">
                  <Globe className="w-3 h-3" />
                  <span>{company.website}</span>
                </div>
              )}
              {company.address && (
                <div className="flex items-center gap-1.5 justify-end">
                  <MapPin className="w-3 h-3" />
                  <span>{company.address}</span>
                </div>
              )}
            </div>
          </div>
          <div className="print-accent-bar h-1 bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600" />
        </>
      )}

      {(meta?.ref || meta?.issuedLabel) && (
        <div
          className={`${padX} py-3 print:py-2 bg-slate-50 border-b border-slate-100 flex justify-between items-center`}
        >
          <div>
            {meta.ref && (
              <>
                <p className="text-xs text-slate-500">Document Reference</p>
                <p className="text-sm font-mono font-semibold text-slate-700">
                  {meta.ref}
                </p>
              </>
            )}
          </div>
          <div className="text-right">
            {meta.issuedLabel && (
              <>
                <p className="text-xs text-slate-500">Issued Date</p>
                <p className="text-sm font-semibold text-slate-700">
                  {meta.issuedLabel}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      <div className={`${padX} ${padY}`}>
        <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-8 print:text-[11pt] print:leading-6">
          {content || "— Letter body preview —"}
        </pre>
      </div>

      {showSignatures && (
        <div
          className={`${padX} pb-8 print:pb-4 grid grid-cols-2 gap-8 print:gap-4`}
        >
          <div>
            <div className="h-14 print:h-8 border-b border-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Authorized Signatory
            </p>
            <p className="text-xs text-slate-500">
              HR Manager — {meta?.companyName ?? companyName}
            </p>
          </div>
          <div>
            <div className="h-14 print:h-8 border-b border-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Employee Acknowledgement
            </p>
            <p className="text-xs text-slate-500">
              {meta?.employeeLabel ?? "Employee"}
            </p>
          </div>
        </div>
      )}

      {useCustom && company.letterheadFooterUrl ? (
        <div className="w-full bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={company.letterheadFooterUrl}
            alt={`${companyName} footer`}
            className="w-full h-auto object-contain object-bottom"
          />
        </div>
      ) : (
        <div
          className={`${padX} py-4 print:py-2 bg-slate-50 border-t border-slate-100 text-center`}
        >
          <p className="text-xs text-slate-400">
            {meta?.footerNote ??
              `This is an officially issued document from ${companyName}. Any unauthorized alteration renders it invalid.`}
          </p>
          {meta?.expiryLabel && (
            <p className="text-xs text-slate-400 mt-1">
              Valid until: {meta.expiryLabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
