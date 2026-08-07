import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

const LeaveCalendar = dynamic(
  () => import("@/components/leave/LeaveCalendar").then((m) => m.LeaveCalendar),
  { loading: () => <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" /> }
);

export default async function LeaveCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const params = await searchParams;
  const tenant = await requirePageTenant();
  const now = new Date();
  const month = parseInt(params.month ?? String(now.getMonth() + 1));
  const year = parseInt(params.year ?? String(now.getFullYear()));

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);

  const leaves = await db.leaveRequest.findMany({
    where: {
      ...viaEmployee(tenant.companyId),
      status: "APPROVED",
      OR: [
        { fromDate: { gte: start, lte: end } },
        { toDate: { gte: start, lte: end } },
        { fromDate: { lte: start }, toDate: { gte: end } },
      ],
    },
    select: {
      id: true,
      fromDate: true,
      toDate: true,
      totalDays: true,
      status: true,
      reason: true,
      employee: {
        select: {
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
      leaveType: { select: { name: true } },
    },
    orderBy: { fromDate: "asc" },
  });

  return <LeaveCalendar month={month} year={year} leaves={leaves} />;
}
