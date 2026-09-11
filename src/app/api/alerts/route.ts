import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import {
  alertsEmailHtml,
  companyAlertRecipients,
  persistCompanyAlert,
} from "@/lib/alert-actions";
import { isMailConfigured, sendEmail } from "@/lib/mail";
import { revalidateModule } from "@/lib/revalidate";
import { parseBody, serverError } from "@/lib/validate";
import { alertCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const alerts = await db.alert.findMany({
      where: { companyId: tenant.companyId },
      orderBy: { scheduledAt: "desc" },
      take: 200,
    });
    return Response.json({ success: true, alerts });
  } catch (err) {
    return serverError("alerts/GET", err, "Failed to list alerts");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, alertCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { type, title, message, targetRole, scheduledAt, targetDepartmentId, venue } =
      parsed.data;

    const saved = await persistCompanyAlert({
      companyId: tenant.companyId,
      type,
      title,
      message,
      targetRole: targetRole || "ALL",
      targetDepartmentId: targetDepartmentId || null,
      venue: venue?.trim() || null,
      scheduledAt: new Date(scheduledAt),
    });
    if (!saved.ok) {
      return apiError(saved.message, 400, "VALIDATION");
    }

    return Response.json({
      success: true,
      alert: saved.alert,
      emailed: saved.emailed,
      error: saved.mailError,
      mailConfigured: saved.mailConfigured,
    });
  } catch (err) {
    return serverError("alerts", err, "Failed");
  }
}

/**
 * Email due alerts to all active employees (+ HR). Marks isSent on success.
 * ?force=1 marks without email.
 */
export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const forceMark =
    new URL(req.url).searchParams.get("force") === "1" ||
    new URL(req.url).searchParams.get("force") === "true";

  try {
    const now = new Date();
    const due = await db.alert.findMany({
      where: {
        companyId: tenant.companyId,
        isSent: false,
        scheduledAt: { lte: now },
      },
    });

    if (due.length === 0) {
      return Response.json({
        success: true,
        marked: 0,
        emailed: 0,
        recipients: 0,
        mocked: false,
        due: 0,
        mailConfigured: isMailConfigured(),
      });
    }

    const { to, bcc, companyName } = await companyAlertRecipients(
      tenant.companyId
    );
    const recipientCount = new Set([...to, ...bcc]).size;

    let emailed = 0;
    let mocked = false;
    let mailError: string | undefined;

    if (!forceMark) {
      if (!isMailConfigured()) {
        return Response.json({
          success: true,
          marked: 0,
          emailed: 0,
          recipients: recipientCount,
          mocked: true,
          due: due.length,
          mailConfigured: false,
          error:
            "Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in .env (or SMTP_URL).",
          message:
            "Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in .env (or SMTP_URL).",
        });
      }

      if (recipientCount === 0) {
        return Response.json({
          success: true,
          marked: 0,
          emailed: 0,
          recipients: 0,
          mocked: false,
          due: due.length,
          mailConfigured: true,
          error: "No employee/admin emails found to send alerts to",
          message: "No employee/admin emails found to send alerts to",
        });
      }

      const result = await sendEmail({
        to: to.length ? to : bcc.slice(0, 1),
        bcc: to.length ? bcc : bcc.slice(1),
        subject: `[EmpHCM] ${due.length} alert(s) — ${companyName ?? "Company"}`,
        html: alertsEmailHtml(due, companyName),
      });

      mocked = !!result.mocked;
      mailError = result.error;
      if (result.ok && !result.mocked) {
        emailed = due.length;
      }
    }

    const shouldMark = forceMark || (emailed > 0 && !mocked);
    let marked = 0;
    if (shouldMark) {
      const result = await db.alert.updateMany({
        where: { id: { in: due.map((a) => a.id) } },
        data: { isSent: true, sentAt: now },
      });
      marked = result.count;
      revalidateModule("alerts");
    }

    return Response.json({
      success: true,
      marked,
      emailed,
      recipients: recipientCount,
      mocked,
      due: due.length,
      mailConfigured: isMailConfigured(),
      error: shouldMark ? undefined : mailError,
      message: shouldMark
        ? undefined
        : mailError ||
          "Email could not be sent. Fix mail config or use Mark without email.",
    });
  } catch (err) {
    return serverError("alerts", err, "Failed to mark alerts sent");
  }
}
