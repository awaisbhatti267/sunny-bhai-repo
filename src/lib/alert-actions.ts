import { db } from "@/lib/db";
import { isMailConfigured, sendEmail } from "@/lib/mail";
import { employeeTenantWhere } from "@/lib/tenant";
import { revalidateModule } from "@/lib/revalidate";

async function companyAlertRecipients(
  companyId: string,
  opts?: { departmentId?: string | null }
) {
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
            role: { in: ["SUPER_ADMIN", "HR_MANAGER", "HR", "DEPT_HEAD", "FINANCE"] },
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
    <h2 style="margin:0 0 8px">EmpHCM Alerts</h2>
    <p style="color:#64748b;margin:0 0 16px">${escapeHtml(companyName ?? "Your company")}</p>
    <ul style="padding-left:18px">${list}</ul>
    <p style="color:#94a3b8;font-size:12px;margin-top:24px">This message was sent from EmpHCM.</p>
  </div>`;
}

export type PersistAlertInput = {
  companyId: string;
  type: string;
  title: string;
  message: string;
  targetRole?: string;
  targetDepartmentId?: string | null;
  venue?: string | null;
  scheduledAt: Date;
};

/** Same create + optional immediate email as POST /api/alerts. */
export async function persistCompanyAlert(input: PersistAlertInput) {
  if (input.targetDepartmentId) {
    const dept = await db.department.findFirst({
      where: { id: input.targetDepartmentId, companyId: input.companyId },
      select: { id: true },
    });
    if (!dept) return { ok: false as const, message: "Department not found." };
  }

  const alert = await db.alert.create({
    data: {
      companyId: input.companyId,
      type: input.type,
      title: input.title.trim().slice(0, 200),
      message: input.message.trim().slice(0, 2000),
      targetRole: input.targetRole || "ALL",
      targetDepartmentId: input.targetDepartmentId || null,
      venue: input.venue?.trim() || null,
      scheduledAt: input.scheduledAt,
      isSent: false,
    },
  });

  let emailed = 0;
  let mailError: string | undefined;
  if (input.scheduledAt.getTime() <= Date.now() && isMailConfigured()) {
    const { to, bcc, companyName } = await companyAlertRecipients(input.companyId, {
      departmentId: input.targetDepartmentId || null,
    });
    if (to.length + bcc.length > 0) {
      const venueLine = input.venue?.trim()
        ? `<p style="color:#475569"><strong>Venue:</strong> ${escapeHtml(input.venue.trim())}</p>`
        : "";
      const result = await sendEmail({
        to: to.length ? to : bcc.slice(0, 1),
        bcc: to.length ? bcc : bcc.slice(1),
        subject: `[EmpHCM] ${input.title} — ${companyName ?? "Alert"}`,
        html:
          alertsEmailHtml(
            [{ title: input.title, message: input.message, type: input.type }],
            companyName
          ) + venueLine,
      });
      if (result.ok && !result.mocked) {
        emailed = 1;
        const sentAt = new Date();
        await db.alert.update({
          where: { id: alert.id },
          data: { isSent: true, sentAt },
        });
        alert.isSent = true;
        alert.sentAt = sentAt;
      } else {
        mailError = result.error;
      }
    }
  }

  revalidateModule("alerts");
  return {
    ok: true as const,
    alert,
    emailed,
    mailError,
    mailConfigured: isMailConfigured(),
  };
}

export { companyAlertRecipients, alertsEmailHtml };
