import { OvertimeApprovalList } from "@/components/payroll/OvertimeApprovalList";
import Link from "next/link";

export default function OvertimeApprovalPage() {
  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Overtime Approval</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review and approve overtime before it is included in payroll
          </p>
        </div>
        <Link
          href="/dashboard/payroll"
          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
        >
          ← Payroll
        </Link>
      </div>
      <OvertimeApprovalList />
    </div>
  );
}
