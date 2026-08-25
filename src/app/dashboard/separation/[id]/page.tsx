import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, UserMinus, Calendar, Clock } from "lucide-react";
import { SeparationActions } from "@/components/separation/SeparationActions";
import { ClearanceChecklist } from "@/components/separation/ClearanceChecklist";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

export default async function SeparationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const record = await db.exitRecord.findFirst({
    where: { id, ...viaEmployee(tenant.companyId) },
    include: { employee: { include: { department: true, position: true } } },
  });
  if (!record) notFound();

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/separation" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">Separation Record</h1>
          <p className="text-sm text-slate-500">{record.separationType.replace(/_/g, " ")}</p>
        </div>
        <span className={`text-sm px-3 py-1 rounded-full font-semibold ${getStatusColor(record.status)}`}>{record.status.replace(/_/g, " ")}</span>
      </div>

      {/* Employee */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center text-xl font-bold text-red-700">
          <UserMinus className="w-6 h-6" />
        </div>
        <div>
          <p className="font-bold text-slate-800 text-lg">{record.employee.firstName} {record.employee.lastName}</p>
          <p className="text-sm text-slate-500">{record.employee.position.title} · {record.employee.department.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">{record.employee.empCode}</p>
        </div>
      </div>

      {/* Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-5 mb-5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
              <UserMinus className="w-4 h-4 text-slate-500" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Type</p>
              <p className="text-sm font-semibold text-slate-800">{record.separationType.replace(/_/g, " ")}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
              <Calendar className="w-4 h-4 text-slate-500" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Last Working Date</p>
              <p className="text-sm font-semibold text-slate-800">{formatDate(record.lastWorkingDate)}</p>
            </div>
          </div>
          {record.noticePeriod && (
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <Clock className="w-4 h-4 text-slate-500" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Notice Period</p>
                <p className="text-sm font-semibold text-slate-800">{record.noticePeriod} days</p>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl mb-4">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Clearance</p>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getStatusColor(record.clearanceStatus)}`}>{record.clearanceStatus}</span>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Settlement</p>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getStatusColor(record.settlementStatus)}`}>{record.settlementStatus}</span>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Amount</p>
            <p className="text-sm font-bold text-slate-800">{record.settlementAmount ? formatCurrency(record.settlementAmount) : "—"}</p>
          </div>
        </div>

        {record.reason && (
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Reason</p>
            <p className="text-sm text-slate-700">{record.reason}</p>
          </div>
        )}

        {record.exitInterviewDate && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500">Exit Interview: {formatDate(record.exitInterviewDate)}</p>
          </div>
        )}
      </div>

      <ClearanceChecklist
        exitId={record.id}
        clearanceJson={record.clearanceJson}
      />

      {/* Actions */}
      <SeparationActions
        exitId={record.id}
        clearanceStatus={record.clearanceStatus}
        settlementStatus={record.settlementStatus}
        status={record.status}
        settlementAmount={record.settlementAmount}
      />
    </div>
  );
}
