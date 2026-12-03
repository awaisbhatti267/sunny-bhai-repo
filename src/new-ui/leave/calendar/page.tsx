import { db } from "@/lib/db";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { LeaveCalendarClient } from "./CalendarClient";

export default async function NewLeaveCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const params = await searchParams;
  const tenant = await requirePageTenant();
  const now = new Date();
  const month = parseInt(params.month ?? String(now.getMonth() + 1));
  const year  = parseInt(params.year  ?? String(now.getFullYear()));

  const start = new Date(year, month - 1, 1);
  const end   = new Date(year, month, 0, 23, 59, 59);

  const leaves = await db.leaveRequest.findMany({
    where: {
      ...viaEmployee(tenant.companyId),
      status: "APPROVED",
      OR: [
        { fromDate: { gte: start, lte: end } },
        { toDate:   { gte: start, lte: end } },
        { fromDate: { lte: start }, toDate: { gte: end } },
      ],
    },
    select: {
      id: true,
      fromDate: true,
      toDate: true,
      status: true,
      employee: { select: { firstName: true, lastName: true } },
      leaveType: { select: { name: true } },
    },
    orderBy: { fromDate: "asc" },
  });

  /* Serialize dates for client */
  const serialized = leaves.map((l) => ({
    ...l,
    fromDate: l.fromDate.toISOString(),
    toDate:   l.toDate.toISOString(),
  }));

  return <LeaveCalendarClient month={month} year={year} leaves={serialized} />;
}


