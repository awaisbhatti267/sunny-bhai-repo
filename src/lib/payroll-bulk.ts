import type { Prisma } from "@prisma/client";

export function buildPayrollBulkWhere({
  companyId,
  month,
  year,
  employeeId,
}: {
  companyId: string | null;
  month: number;
  year: number;
  employeeId?: string | null;
}): Prisma.PayrollRecordWhereInput {
  const where: Prisma.PayrollRecordWhereInput = {
    month,
    year,
    status: "PROCESSED",
  };

  if (companyId) {
    where.companyId = companyId;
  } else {
    where.companyId = "__none__";
  }

  if (employeeId) {
    where.employeeId = employeeId;
  }

  return where;
}
