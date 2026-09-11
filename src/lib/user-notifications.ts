import { db } from "@/lib/db";
import { isMailConfigured, sendEmail } from "@/lib/mail";
import { formatCurrency } from "@/lib/utils";

export const NOTIFICATION_TYPE = {
  PAYROLL_PAID: "PAYROLL_PAID",
} as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type PayrollPaidNotifyRecord = {
  id: string;
  month: number;
  year: number;
  netPay: number;
  employee: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    user: { email: string; isActive: boolean } | null;
  };
};

function periodLabel(month: number, year: number) {
  return `${MONTHS[month - 1] ?? `Month ${month}`} ${year}`;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Create in-app (and optional email) notifications when salary is marked paid.
 * Never throws — payroll status update must still succeed.
 */
export async function notifyPayrollPaid(opts: {
  companyId: string | null;
  currency?: string | null;
  records: PayrollPaidNotifyRecord[];
}): Promise<void> {
  const records = opts.records.filter((r) => r.employee?.userId);
  if (records.length === 0) return;

  const currency = opts.currency || "PKR";

  try {
    await db.userNotification.createMany({
      data: records.map((r) => {
        const period = periodLabel(r.month, r.year);
        const amount = formatCurrency(r.netPay, currency);
        return {
          userId: r.employee.userId,
          companyId: opts.companyId,
          type: NOTIFICATION_TYPE.PAYROLL_PAID,
          title: "Salary Paid",
          message: `Your ${period} salary (${amount}) has been marked as paid. Open your payslip to view details.`,
          href: `/dashboard/my-payslips/${r.id}`,
          entityId: r.id,
        };
      }),
      skipDuplicates: true,
    });
  } catch (err) {
    console.error("[notifyPayrollPaid] inbox failed", err);
    return;
  }

  if (!isMailConfigured()) return;

  void sendPayrollPaidEmails({
    companyId: opts.companyId,
    currency,
    records,
  }).catch((err) => {
    console.error("[notifyPayrollPaid] email failed", err);
  });
}

async function sendPayrollPaidEmails(opts: {
  companyId: string | null;
  currency: string;
  records: PayrollPaidNotifyRecord[];
}) {
  const userIds = [...new Set(opts.records.map((r) => r.employee.userId))];
  const prefs = await db.notificationPref.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, emailEnabled: true, payroll: true },
  });
  const prefByUser = new Map(prefs.map((p) => [p.userId, p]));

  for (const r of opts.records) {
    const pref = prefByUser.get(r.employee.userId);
    if (pref && (!pref.emailEnabled || !pref.payroll)) continue;

    const to =
      (r.employee.user?.isActive !== false && r.employee.user?.email) ||
      r.employee.email;
    if (!to?.includes("@")) continue;

    const period = periodLabel(r.month, r.year);
    const amount = formatCurrency(r.netPay, opts.currency);
    const name = `${r.employee.firstName} ${r.employee.lastName}`.trim();

    await sendEmail({
      to,
      subject: `Your ${period} salary has been paid`,
      html: `
  <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
    <h2 style="margin:0 0 8px">Salary Paid</h2>
    <p style="margin:0 0 12px">Hi ${escapeHtml(name || "there")},</p>
    <p style="margin:0 0 12px">HR has marked your <strong>${escapeHtml(period)}</strong> salary as paid.</p>
    <p style="margin:0 0 16px">Net pay: <strong>${escapeHtml(amount)}</strong></p>
    <p style="color:#64748b;font-size:13px;margin:0">Open EmpHCM → My Payslips to view your salary slip.</p>
  </div>`,
    });
  }
}

export const payrollPaidEmployeeSelect = {
  userId: true,
  email: true,
  firstName: true,
  lastName: true,
  user: { select: { email: true, isActive: true } },
} as const;
