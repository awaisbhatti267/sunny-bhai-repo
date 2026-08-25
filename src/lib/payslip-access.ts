import { db } from "@/lib/db";

/** Last N processed/paid slips for an employee (newest first). */
export async function getRecentPayslipsForEmployee(
  employeeId: string,
  companyId: string,
  monthCount: number
) {
  return db.payrollRecord.findMany({
    where: {
      employeeId,
      status: { in: ["PROCESSED", "PAID"] },
      employee: { user: { companyId } },
    },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    take: Math.min(3, Math.max(1, monthCount)),
    select: {
      id: true,
      month: true,
      year: true,
      netPay: true,
      status: true,
    },
  });
}

/** Employee may download this slip only if covered by an approved request. */
export async function canEmployeeDownloadPayslip(params: {
  employeeId: string;
  companyId: string;
  payrollRecordId: string;
  requestId?: string | null;
}): Promise<boolean> {
  const { employeeId, companyId, payrollRecordId, requestId } = params;
  if (!requestId) return false;

  const req = await db.payslipRequest.findFirst({
    where: {
      id: requestId,
      employeeId,
      companyId,
      status: "APPROVED",
    },
  });
  if (!req) return false;

  const slips = await getRecentPayslipsForEmployee(
    employeeId,
    companyId,
    req.monthCount
  );
  return slips.some((s) => s.id === payrollRecordId);
}
