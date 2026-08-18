import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, Plane, Calendar, DollarSign, Hotel } from "lucide-react";
import { TravelApproveButton } from "@/components/travel/TravelApproveButton";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { APPROVER_ROLES, hasAnyRole } from "@/lib/rbac";

export default async function TravelDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const req = await db.travelRequest.findFirst({
    where: { id, ...viaEmployee(tenant.companyId) },
    include: { employee: { include: { department: true, position: true } } },
  });
  if (!req) notFound();

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/travel" className="p-2 hover:bg-slate-100 rounded-lg"><ArrowLeft className="w-4 h-4 text-slate-500" /></Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">Travel Request</h1>
          <p className="text-sm text-slate-500">{req.employee.firstName} {req.employee.lastName} · {req.destination}</p>
        </div>
        <span className={`text-sm px-3 py-1 rounded-full font-semibold ${getStatusColor(req.status)}`}>{req.status}</span>
      </div>

      {/* Employee */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-xl font-bold text-blue-700">
          {req.employee.firstName[0]}{req.employee.lastName[0]}
        </div>
        <div>
          <p className="font-bold text-slate-800">{req.employee.firstName} {req.employee.lastName}</p>
          <p className="text-sm text-slate-500">{req.employee.position.title} · {req.employee.department.name}</p>
        </div>
        <div className="ml-auto">
          <TravelApproveButton
            requestId={req.id}
            status={req.status}
            canApprove={hasAnyRole(tenant.role, APPROVER_ROLES)}
          />
        </div>
      </div>

      {/* Details */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-5">
          {[
            { icon: MapPin,     label: "Destination",    value: req.destination },
            { icon: Plane,      label: "Transport",      value: req.transport ?? "Not specified" },
            { icon: Calendar,   label: "Departure",      value: formatDate(req.departureDate) },
            { icon: Calendar,   label: "Return",         value: req.returnDate ? formatDate(req.returnDate) : "One-way" },
            { icon: DollarSign, label: "Estimated Cost", value: req.estimatedCost != null ? formatCurrency(req.estimatedCost) : "—" },
            { icon: Hotel,      label: "Accommodation",  value: req.accommodation ?? "Not required" },
          ].map(i => (
            <div key={i.label} className="flex items-start gap-2.5">
              <div className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <i.icon className="w-4 h-4 text-slate-500" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{i.label}</p>
                <p className="text-sm font-semibold text-slate-800">{i.value}</p>
              </div>
            </div>
          ))}
        </div>

        {req.purpose && (
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Purpose</p>
            <p className="text-sm text-slate-700">{req.purpose}</p>
          </div>
        )}
        {req.notes && (
          <div className="pt-4 border-t border-slate-100 mt-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Notes</p>
            <p className="text-sm text-slate-700">{req.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
