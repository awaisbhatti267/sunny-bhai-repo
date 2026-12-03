import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole } from "@/lib/tenant";
import { ArrowLeft, MapPin, Plane, Calendar, CalendarCheck, DollarSign, Building2, UserRound } from "lucide-react";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING:  "bg-amber-500 text-white",
    APPROVED: "bg-green-500 text-white",
    REJECTED: "bg-red-500 text-white",
    PAID:     "bg-blue-500 text-white",
  };
  return (
    <span className={`text-sm font-semibold px-3 py-1.5 rounded-lg ${map[status] ?? "bg-gray-200 text-gray-700"}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function InfoItem({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5 text-gray-400" />
      </div>
      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className="text-sm font-medium text-gray-800">{value}</p>
      </div>
    </div>
  );
}

export default async function TravelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id }   = await params;
  const tenant   = await requirePageTenant();
  const myId     = isEmployeeRole(tenant.role) ? await getMyEmployeeId() : null;

  const req = await db.travelRequest.findFirst({
    where: {
      id,
      employee: { user: { companyId: tenant.companyId } },
      ...(myId ? { employeeId: myId } : {}),
    },
    include: {
      employee: { include: { position: true } },
    },
  });

  if (!req) notFound();

  const emp = req.employee;

  const fmtDate = (d: Date | null) =>
    d ? new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : "—";

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      {/* Back link */}
      <Link href="/dashboard/travel" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To Expenses
      </Link>

      {/* Title + status */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Expense Claim</h1>
          <p className="text-sm text-gray-400 mt-0.5">{req.purpose ?? req.destination}</p>
        </div>
        <StatusBadge status={req.status} />
      </div>

      {/* Employee card */}
      <div className="bg-white border border-gray-100 rounded-xl px-5 py-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#FFB900]/20 flex items-center justify-center shrink-0">
          <UserRound className="w-5 h-5 text-[#FFB900]" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{emp.firstName} {emp.lastName}</p>
          <p className="text-xs text-gray-400">{emp.position?.title ?? "Employee"}</p>
        </div>
      </div>

      {/* Details card */}
      <div className="bg-white border border-gray-100 rounded-xl p-5 space-y-4">

        {/* Grid info */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <InfoItem icon={MapPin}       label="Destination"     value={req.destination} />
          <InfoItem icon={Plane}        label="Transport"       value={req.transport ?? "Not specified"} />
          <InfoItem icon={Calendar}     label="Departure"       value={fmtDate(req.departureDate)} />
          <InfoItem icon={CalendarCheck}label="Return"          value={fmtDate(req.returnDate)} />
          <InfoItem icon={DollarSign}   label="Estimated Cost"  value={req.estimatedCost ? `Rs ${Math.round(req.estimatedCost).toLocaleString("en-PK")}` : "—————————"} />
          <InfoItem icon={Building2}    label="Accommodation"   value={req.accommodation ?? "Not required"} />
        </div>

        {/* Purpose */}
        {req.purpose && (
          <div className="pt-4 border-t border-gray-100">
            <p className="text-sm font-semibold text-gray-800 mb-1">Purpose</p>
            <p className="text-sm text-gray-500 leading-relaxed">{req.purpose}</p>
          </div>
        )}

        {/* Notes */}
        {req.notes && (
          <div className="pt-4 border-t border-gray-100">
            <p className="text-sm font-semibold text-gray-800 mb-1">Notes</p>
            <p className="text-sm text-gray-500 leading-relaxed">{req.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
