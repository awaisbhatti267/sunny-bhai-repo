import { db } from "@/lib/db";
import { ExpenseClaimForm } from "@/components/expense/ExpenseClaimForm";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";

export default async function NewExpensePage() {
  const tenant = await requirePageTenant();
  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: { id: true, firstName: true, lastName: true, empCode: true, department: { select: { name: true } } },
    orderBy: { firstName: "asc" },
  });
  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Submit Expense Claim</h1>
        <p className="text-sm text-slate-500 mt-0.5">Submit an expense for reimbursement</p>
      </div>
      <ExpenseClaimForm employees={employees} />
    </div>
  );
}
