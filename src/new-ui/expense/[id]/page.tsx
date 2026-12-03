import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole } from "@/lib/tenant";
import { ArrowLeft, UserRound } from "lucide-react";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING:  "bg-amber-100 text-amber-700 border border-amber-200",
    APPROVED: "bg-green-100 text-green-700 border border-green-200",
    REJECTED: "bg-red-100 text-red-700 border border-red-200",
    PAID:     "bg-blue-100 text-blue-700 border border-blue-200",
  };
  return (
    <span className={`text-sm font-semibold px-3 py-1 rounded-lg ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const map: Record<string, string> = {
    TRAVEL:          "bg-[#FFB900] text-white",
    FOOD:            "bg-green-500 text-white",
    MEDICAL:         "bg-red-500 text-white",
    ACCOMMODATION:   "bg-purple-500 text-white",
    COMMUNICATION:   "bg-blue-500 text-white",
    SOFTWARE:        "bg-indigo-500 text-white",
    OTHER:           "bg-gray-500 text-white",
  };
  const label: Record<string, string> = {
    TRAVEL: "Travel", FOOD: "Food", MEDICAL: "Medical",
    ACCOMMODATION: "Accommodation", COMMUNICATION: "Communication",
    SOFTWARE: "Software", OTHER: "Other",
  };
  return (
    <span className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${map[category] ?? "bg-gray-500 text-white"}`}>
      {label[category] ?? category}
    </span>
  );
}

export default async function ExpenseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const myId = isEmployeeRole(tenant.role) ? await getMyEmployeeId() : null;

  const claim = await db.expenseClaim.findFirst({
    where: {
      id,
      employee: { user: { companyId: tenant.companyId } },
      ...(myId ? { employeeId: myId } : {}),
    },
    include: {
      employee: {
        include: { position: true },
      },
    },
  });

  if (!claim) notFound();

  const emp = claim.employee;

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      {/* ── Back link ── */}
      <Link href="/dashboard/expense" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To Expenses
      </Link>

      {/* ── Title + status ── */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Expense Claim</h1>
          <p className="text-sm text-gray-400 mt-0.5">{claim.title}</p>
        </div>
        <StatusBadge status={claim.status} />
      </div>

      {/* ── Employee card ── */}
      <div className="bg-white border border-gray-100 rounded-xl px-5 py-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#FFB900]/20 flex items-center justify-center shrink-0">
          <UserRound className="w-5 h-5 text-[#FFB900]" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{emp.firstName} {emp.lastName}</p>
          <p className="text-xs text-gray-400">{emp.position?.title ?? "Employee"}</p>
        </div>
      </div>

      {/* ── Claim details card ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-5 space-y-4">
        {/* Title + category */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Claim Title</p>
            <p className="text-sm font-semibold text-gray-900">{claim.title}</p>
          </div>
          <CategoryBadge category={claim.category} />
        </div>

        {/* Amount, Currency, Claim Date */}
        <div className="grid grid-cols-3 gap-4 pt-3 border-t border-gray-100">
          <div>
            <p className="text-xs text-gray-400 mb-1">Amount</p>
            <p className="text-sm font-bold text-gray-900">Rs {Math.round(claim.amount).toLocaleString("en-PK")}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Currency</p>
            <p className="text-sm text-gray-500">{claim.currency ?? "············"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">Claim Date</p>
            <p className="text-sm font-medium text-gray-900">
              {new Date(claim.claimDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
        </div>

        {/* Description */}
        {claim.description && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-400 mb-2">Description</p>
            <p className="text-sm text-gray-600 leading-relaxed">{claim.description}</p>
          </div>
        )}

        {/* Receipt */}
        {claim.receiptUrl && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-400 mb-2">Receipt</p>
            <a href={claim.receiptUrl} target="_blank" rel="noopener noreferrer"
              className="text-xs text-[#D10056] hover:underline font-medium">
              View Receipt →
            </a>
          </div>
        )}

        {/* Review note if rejected/approved */}
        {claim.approvedAt && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-400 mb-1">Approved On</p>
            <p className="text-sm text-gray-700">
              {new Date(claim.approvedAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
