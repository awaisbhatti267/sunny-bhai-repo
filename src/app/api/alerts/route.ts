import { db } from "@/lib/db";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { sendEmail } from "@/lib/mail";
import { revalidateModule } from "@/lib/revalidate";
import { parseBody, serverError } from "@/lib/validate";
import { alertCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, alertCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { type, title, message, targetRole, scheduledAt } = parsed.data;

    const alert = await db.alert.create({
      data: {
        companyId: tenant.companyId,
        type,
        title,
        message,
        targetRole: targetRole || "HR_MANAGER",
        scheduledAt: new Date(scheduledAt),
        isSent: false,
      },
    });
    revalidateModule("alerts");
    return Response.json({ success: true, alert });
  } catch (err) {
    return serverError("alerts", err, "Failed");
  }
}

/**
 * Attempt email for due alerts. Only marks isSent when delivery is real
 * (not mocked / not configured). Supports ?force=1 to mark without email.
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
        mocked: false,
      });
    }

    const company = await db.company.findUnique({
      where: { id: tenant.companyId },
      select: { email: true, name: true },
    });

    const admins = await db.user.findMany({
      where: {
        companyId: tenant.companyId,
        isActive: true,
        role: { in: ["SUPER_ADMIN", "HR_MANAGER"] },
      },
      select: { email: true },
    });

    const recipients = new Set<string>();
    if (company?.email) recipients.add(company.email);
    for (const a of admins) {
      if (a.email) recipients.add(a.email);
    }

    let emailed = 0;
    let mocked = false;
    let mailError: string | undefined;

    if (recipients.size > 0) {
      const listHtml = due
        .map(
          (a) =>
            `<li><strong>${escapeHtml(a.title)}</strong> — ${escapeHtml(a.message)}</li>`
        )
        .join("");
      const result = await sendEmail({
        to: Array.from(recipients),
        subject: `[WorkNest] ${due.length} alert(s) — ${company?.name ?? "Company"}`,
        html: `<p>The following alerts are due:</p><ul>${listHtml}</ul>`,
      });
      mocked = !!result.mocked;
      mailError = result.error;
      if (result.ok && !result.mocked) emailed = due.length;
    } else {
      mailError = "No recipient emails configured for company/HR admins";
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
      mocked,
      due: due.length,
      error: shouldMark ? undefined : mailError,
      message: shouldMark
        ? undefined
        : mailError ||
          "Alerts were not marked sent because email was not delivered. Use force=1 to mark manually.",
    });
  } catch (err) {
    return serverError("alerts", err, "Failed to mark alerts sent");
  }
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
