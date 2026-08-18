import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { isMailConfigured, sendEmail } from "@/lib/mail";
import { employeeTenantWhere } from "@/lib/tenant";
import { revalidateModule } from "@/lib/revalidate";
import { parseBody, serverError } from "@/lib/validate";
import { alertCreateSchema } from "@/lib/validators";

/** Active company staff emails (employees + users) for alert blasts. */
async function companyAlertRecipients(
  companyId: string,
  opts?: { departmentId?: string | null }
): Promise<{
  to: string[];
  bcc: string[];
  companyName: string | null;
}> {
  const [company, employees, admins] = await Promise.all([
    db.company.findUnique({
      where: { id: companyId },
      select: { email: true, name: true },
    }),
    db.employee.findMany({
      where: {
        status: "ACTIVE",
        ...employeeTenantWhere(companyId),
        ...(opts?.departmentId ? { departmentId: opts.departmentId } : {}),
      },
      select: {
        email: true,
        user: { select: { email: true, isActive: true } },
      },
    }),
    opts?.departmentId
      ? Promise.resolve([] as { email: string }[])
      : db.user.findMany({
          where: {
            companyId,
            isActive: true,
            role: { in: ["SUPER_ADMIN", "HR_MANAGER", "DEPT_HEAD", "FINANCE"] },
          },
          select: { email: true },
        }),
  ]);

  const staff = new Set<string>();
  for (const e of employees) {
    const addr = (e.user?.isActive !== false && e.user?.email) || e.email;
    if (addr?.includes("@")) staff.add(addr.trim().toLowerCase());
  }
  for (const a of admins) {
    if (a.email?.includes("@")) staff.add(a.email.trim().toLowerCase());
  }

  const to: string[] = [];
  if (!opts?.departmentId && company?.email?.includes("@")) {
    to.push(company.email.trim().toLowerCase());
  } else if (admins[0]?.email) {
    to.push(admins[0].email.trim().toLowerCase());
  } else if ([...staff][0]) {
    to.push([...staff][0]);
  }

  // Everyone else via BCC (privacy + blast)
  const bcc = [...staff].filter((e) => !to.includes(e));

  return { to, bcc, companyName: company?.name ?? null };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function alertsEmailHtml(
  alerts: { title: string; message: string; type: string }[],
  companyName: string | null
) {
  const list = alerts
    .map(
      (a) =>
        `<li style="margin-bottom:12px"><strong>${escapeHtml(a.title)}</strong>
        <span style="color:#64748b;font-size:12px"> (${escapeHtml(a.type)})</span>
        <br/><span style="color:#334155">${escapeHtml(a.message)}</span></li>`
    )
    .join("");
  return `
  <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
    <h2 style="margin:0 0 8px">WorkNest Alerts</h2>
    <p style="color:#64748b;margin:0 0 16px">${escapeHtml(companyName ?? "Your company")}</p>
    <ul style="padding-left:18px">${list}</ul>
    <p style="color:#94a3b8;font-size:12px;margin-top:24px">This message was sent from WorkNest HCM.</p>
  </div>`;
}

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

    if (targetDepartmentId) {
      const dept = await db.department.findFirst({
        where: { id: targetDepartmentId, companyId: tenant.companyId },
        select: { id: true },
      });
      if (!dept) {
        return apiError("Department not found", 400, "VALIDATION");
      }
    }

    const when = new Date(scheduledAt);
    const alert = await db.alert.create({
      data: {
        companyId: tenant.companyId,
        type,
        title,
        message,
        targetRole: targetRole || "ALL",
        targetDepartmentId: targetDepartmentId || null,
        venue: venue?.trim() || null,
        scheduledAt: when,
        isSent: false,
      },
    });

    let emailed = 0;
    let mailError: string | undefined;
    // If already due, email recipients immediately
    if (when.getTime() <= Date.now() && isMailConfigured()) {
      const { to, bcc, companyName } = await companyAlertRecipients(
        tenant.companyId,
        { departmentId: targetDepartmentId || null }
      );
      if (to.length + bcc.length > 0) {
        const venueLine = venue?.trim()
          ? `<p style="color:#475569"><strong>Venue:</strong> ${escapeHtml(venue.trim())}</p>`
          : "";
        const result = await sendEmail({
          to: to.length ? to : bcc.slice(0, 1),
          bcc: to.length ? bcc : bcc.slice(1),
          subject: `[WorkNest] ${title} — ${companyName ?? "Alert"}`,
          html:
            alertsEmailHtml([{ title, message, type }], companyName) +
            venueLine,
        });
        if (result.ok && !result.mocked) {
          emailed = 1;
          await db.alert.update({
            where: { id: alert.id },
            data: { isSent: true, sentAt: new Date() },
          });
        } else {
          mailError = result.error;
        }
      }
    }

    revalidateModule("alerts");
    return Response.json({
      success: true,
      alert,
      emailed,
      error: mailError,
      mailConfigured: isMailConfigured(),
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
        subject: `[WorkNest] ${due.length} alert(s) — ${companyName ?? "Company"}`,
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
