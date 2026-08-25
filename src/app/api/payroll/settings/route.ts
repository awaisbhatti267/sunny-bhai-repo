import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import { parseBody, serverError } from "@/lib/validate";
import {
  ensurePayrollDefaults,
  toOvertimeSettingsDTO,
  toTaxSettingsDTO,
  toWorkScheduleDTO,
} from "@/lib/payroll-engine/settings";
import { logPayrollAudit } from "@/lib/payroll-engine/audit";
import { DEFAULT_TAX_BRACKETS } from "@/lib/payroll-engine/tax";

const SETTINGS_ROLES = [...new Set([...HR_ROLES, ...PAYROLL_ROLES])];

const patchSchema = z.object({
  schedule: z
    .object({
      name: z.string().optional(),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      breakMinutes: z.coerce.number().int().min(0).max(480),
      workingDays: z.array(z.number().int().min(1).max(7)),
      isNightShift: z.boolean().optional(),
    })
    .optional(),
  overtime: z
    .object({
      method: z.enum(["FIXED_HOURLY", "SALARY_BASED", "MULTIPLIER"]),
      fixedHourlyRate: z.coerce.number().nonnegative(),
      salaryMultiplier: z.coerce.number().positive(),
      weekdayRate: z.coerce.number().nonnegative().nullable().optional(),
      weekendRate: z.coerce.number().nonnegative().nullable().optional(),
      holidayRate: z.coerce.number().nonnegative().nullable().optional(),
      minOtMinutes: z.coerce.number().int().min(0),
      roundingMinutes: z.coerce.number().int().min(1),
      requiresApproval: z.boolean(),
      autoApproveUnderMinutes: z.coerce.number().int().min(0),
    })
    .optional(),
  tax: z
    .object({
      taxYear: z.coerce.number().int(),
      method: z.enum(["PROGRESSIVE", "FLAT", "FIXED"]),
      flatRate: z.coerce.number().nullable().optional(),
      fixedMonthlyTax: z.coerce.number().nullable().optional(),
      taxFreeThreshold: z.coerce.number().nonnegative(),
      brackets: z
        .array(z.object({ limit: z.number(), rate: z.number() }))
        .optional(),
    })
    .optional(),
});

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const roleErr = await requireRoles(tenant, SETTINGS_ROLES);
  if (roleErr) return roleErr;

  try {
    await ensurePayrollDefaults(tenant.companyId);

    const [schedule, overtime, tax] = await Promise.all([
      db.workSchedule.findFirst({
        where: { companyId: tenant.companyId, isDefault: true },
      }),
      db.overtimeSettings.findUnique({
        where: { companyId: tenant.companyId },
      }),
      db.taxSettings.findUnique({ where: { companyId: tenant.companyId } }),
    ]);

    return Response.json({
      success: true,
      schedule: schedule ? toWorkScheduleDTO(schedule) : null,
      overtime: overtime ? toOvertimeSettingsDTO(overtime) : null,
      tax: tax ? toTaxSettingsDTO(tax) : null,
    });
  } catch (err) {
    return serverError("payroll/settings GET", err, "Failed to load settings");
  }
}

export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const roleErr = await requireRoles(tenant, SETTINGS_ROLES);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, patchSchema);
    if (!parsed.ok) return parsed.error;

    await ensurePayrollDefaults(tenant.companyId);

    if (parsed.data.schedule) {
      const s = parsed.data.schedule;
      const existing = await db.workSchedule.findFirst({
        where: { companyId: tenant.companyId, isDefault: true },
      });
      const data = {
        startTime: s.startTime,
        endTime: s.endTime,
        breakMinutes: s.breakMinutes,
        workingDays: JSON.stringify(s.workingDays),
        isNightShift: s.isNightShift ?? false,
        name: s.name ?? "Default",
      };
      if (existing) {
        await db.workSchedule.update({ where: { id: existing.id }, data });
        await logPayrollAudit({
          companyId: tenant.companyId,
          entityType: "WorkSchedule",
          entityId: existing.id,
          action: "UPDATE",
          newValue: data,
          userId: tenant.userId,
        });
      } else {
        await db.workSchedule.create({
          data: { companyId: tenant.companyId, isDefault: true, ...data },
        });
      }
    }

    if (parsed.data.overtime) {
      const o = parsed.data.overtime;
      await db.overtimeSettings.upsert({
        where: { companyId: tenant.companyId },
        create: { companyId: tenant.companyId, ...o },
        update: o,
      });
      await logPayrollAudit({
        companyId: tenant.companyId,
        entityType: "OvertimeSettings",
        action: "UPDATE",
        newValue: o,
        userId: tenant.userId,
      });
    }

    if (parsed.data.tax) {
      const t = parsed.data.tax;
      await db.taxSettings.upsert({
        where: { companyId: tenant.companyId },
        create: {
          companyId: tenant.companyId,
          taxYear: t.taxYear,
          method: t.method,
          flatRate: t.flatRate ?? null,
          fixedMonthlyTax: t.fixedMonthlyTax ?? null,
          taxFreeThreshold: t.taxFreeThreshold,
          bracketsJson: JSON.stringify(
            t.brackets ?? DEFAULT_TAX_BRACKETS
          ),
        },
        update: {
          taxYear: t.taxYear,
          method: t.method,
          flatRate: t.flatRate ?? null,
          fixedMonthlyTax: t.fixedMonthlyTax ?? null,
          taxFreeThreshold: t.taxFreeThreshold,
          bracketsJson: JSON.stringify(
            t.brackets ?? DEFAULT_TAX_BRACKETS
          ),
        },
      });
      await logPayrollAudit({
        companyId: tenant.companyId,
        entityType: "TaxSettings",
        action: "UPDATE",
        newValue: t,
        userId: tenant.userId,
      });
    }

    return Response.json({ success: true });
  } catch (err) {
    return serverError("payroll/settings PATCH", err, "Failed to save settings");
  }
}
