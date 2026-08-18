import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import {
  requirePageTenant,
  employeeTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";

const ExpenseClaimForm = dynamic(
  () =>
    import("@/components/expense/ExpenseClaimForm").then((m) => m.ExpenseClaimForm),
  { loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function NewExpensePage() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const employees = await db.employee.findMany({
    where:
      employeeView && myEmployeeId
        ? { id: myEmployeeId }
        : { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      department: { select: { name: true } },
    },
    orderBy: { firstName: "asc" },
  });

  const lockedEmployeeId =
    employeeView && myEmployeeId ? myEmployeeId : undefined;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Submit Expense Claim</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {employeeView
            ? "Submit an expense for yourself"
            : "Submit an expense for reimbursement"}
        </p>
      </div>
      <ExpenseClaimForm
        employees={employees}
        lockedEmployeeId={lockedEmployeeId}
        hideEmployeeSelect={!!lockedEmployeeId}
      />
    </div>
  );
}
