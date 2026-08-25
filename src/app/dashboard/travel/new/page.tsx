import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import {
  requirePageTenant,
  employeeTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";

const TravelRequestForm = dynamic(
  () =>
    import("@/components/travel/TravelRequestForm").then(
      (m) => m.TravelRequestForm
    ),
  { loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function NewTravelPage() {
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
        <h1 className="text-xl font-bold text-slate-800">New Travel Request</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {employeeView
            ? "Submit a business travel request for yourself"
            : "Submit a business travel request for approval"}
        </p>
      </div>
      <TravelRequestForm
        employees={employees}
        lockedEmployeeId={lockedEmployeeId}
        hideEmployeeSelect={!!lockedEmployeeId}
      />
    </div>
  );
}
