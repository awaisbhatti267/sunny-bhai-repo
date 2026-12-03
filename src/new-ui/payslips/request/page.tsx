import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PayslipRequestFormClient } from "../RequestForm";

export default function RequestOfficialSlipPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-4">

      {/* Back link */}
      <Link href="/dashboard/my-payslips" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To My Payslips
      </Link>

      {/* Form card */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        <h1 className="text-xl font-bold text-gray-900 mb-1">Request Official Salary Slips</h1>
        <p className="text-sm text-gray-400 mb-6">HR issues stamped and signed copies for banks, visas and loan applications.</p>
        <PayslipRequestFormClient />
      </div>
    </div>
  );
}
