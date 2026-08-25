import { db } from "@/lib/db";

export async function logPayrollAudit(params: {
  companyId: string;
  entityType: string;
  entityId?: string;
  action: string;
  oldValue?: unknown;
  newValue?: unknown;
  userId?: string;
  reason?: string;
}) {
  await db.payrollAuditLog.create({
    data: {
      companyId: params.companyId,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      action: params.action,
      oldValue: params.oldValue != null ? JSON.stringify(params.oldValue) : null,
      newValue: params.newValue != null ? JSON.stringify(params.newValue) : null,
      userId: params.userId ?? null,
      reason: params.reason ?? null,
    },
  });
}
