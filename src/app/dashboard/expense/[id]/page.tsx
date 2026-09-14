import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Receipt } from "lucide-react";
import { ExpenseApproveButton } from "@/components/expense/ExpenseApproveButton";
import { getMyEmployeeId, isEmployeeRole, requirePageTenant, viaEmployee } from "@/lib/tenant";
import { APPROVER_ROLES, hasAnyRole, PAYROLL_ROLES } from "@/lib/rbac";

export default async function ExpenseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const selfScope = isEmployeeRole(tenant.role)
    ? { employeeId: (await getMyEmployeeId()) ?? "__none__" }
    : {};
  const claim = await db.expenseClaim.findFirst({
    where: { id, ...viaEmployee(tenant.companyId), ...selfScope },
    include: { employee: { include: { department: true, position: true } } },
  });
  if (!claim) notFound();

  const catColors: Record<string, string> = {
    TRAVEL: "bg-blue-100 text-blue-700", FOOD: "bg-orange-100 text-orange-700",
    MEDICAL: "bg-red-100 text-red-700", ACCOMMODATION: "bg-purple-100 text-purple-700",
    COMMUNICATION: "bg-cyan-100 text-cyan-700", OTHER: "bg-slate-100 text-slate-700",
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/expense" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">Expense Claim</h1>
          <p className="text-sm text-slate-500">{claim.title}</p>
        </div>
        <span className={`text-sm px-3 py-1 rounded-full font-semibold ${getStatusColor(claim.status)}`}>{claim.status}</span>
      </div>

      {/* Employee */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 bg-green-100 rounded-2xl flex items-center justify-center text-xl font-bold text-green-700">
          {claim.employee.firstName[0]}{claim.employee.lastName[0]}
        </div>
        <div className="flex-1">
          <p className="font-bold text-slate-800">{claim.employee.firstName} {claim.employee.lastName}</p>
          <p className="text-sm text-slate-500">{claim.employee.position.title} · {claim.employee.department.name}</p>
        </div>
        <ExpenseApproveButton
          claimId={claim.id}
          status={claim.status}
          canApprove={hasAnyRole(tenant.role, APPROVER_ROLES)}
          canMarkPaid={hasAnyRole(tenant.role, PAYROLL_ROLES)}
        />
      </div>

      {/* Claim Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Claim Title</p>
            <p className="font-semibold text-slate-800">{claim.title}</p>
          </div>
          <span className={`text-sm px-3 py-1 rounded-full font-semibold ${catColors[claim.category] ?? "bg-slate-100 text-slate-700"}`}>{claim.category}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Amount</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(claim.amount)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Currency</p>
            <p className="text-lg font-semibold text-slate-700">{claim.currency}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Claim Date</p>
            <p className="text-sm font-semibold text-slate-700">{formatDate(claim.claimDate)}</p>
          </div>
        </div>

        {claim.description && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Description</p>
            <p className="text-sm text-slate-700">{claim.description}</p>
          </div>
        )}

        {claim.receiptUrl && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Receipt</p>
            <a href={claim.receiptUrl} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
              <Receipt className="w-4 h-4" /> View Receipt
            </a>
          </div>
        )}

        {claim.approvedAt && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Approved</p>
            <p className="text-sm text-slate-700">{formatDate(claim.approvedAt)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
