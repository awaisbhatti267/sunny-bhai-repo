import { z } from "zod";

const emailField = z
  .string()
  .trim()
  .email("Valid email is required")
  .transform((e) => e.toLowerCase());

/** Accepts contact page + book-demo field names from the marketing forms. */
export const inboundLeadSchema = z
  .object({
    source: z.enum(["contact", "demo"]).optional(),
    fullName: z.string().optional(),
    name: z.string().optional(),
    email: emailField,
    companyName: z.string().optional(),
    company: z.string().optional(),
    phone: z.string().optional(),
    employeeCount: z.string().optional(),
    teamSize: z.string().optional(),
    topic: z.string().optional(),
    primaryNeed: z.string().optional(),
    message: z.string().optional(),
    challenge: z.string().optional(),
  })
  .transform((data) => {
    const fullName = (data.fullName || data.name || "").trim();
    const message = (data.message || data.challenge || "").trim();
    const source =
      data.source === "contact" || data.topic
        ? ("contact" as const)
        : ("demo" as const);

    return {
      source,
      fullName,
      email: data.email,
      companyName: (data.companyName || data.company || "").trim() || "—",
      phone: (data.phone || "").trim() || "—",
      employeeCount:
        (data.employeeCount || data.teamSize || "").trim() || "—",
      topic: (data.topic || data.primaryNeed || "General inquiry").trim(),
      message,
    };
  })
  .superRefine((data, ctx) => {
    if (data.fullName.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Full name is required",
        path: ["fullName"],
      });
    }
    if (data.message.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Message is required",
        path: ["message"],
      });
    }
  });

export type NormalizedLead = z.infer<typeof inboundLeadSchema>;

export function contactInboxEmail(): string {
  return (
    process.env.CONTACT_INBOX_EMAIL?.trim().toLowerCase() ||
    "sunnywazir61@gmail.com"
  );
}

export function leadNotificationHtml(lead: NormalizedLead): string {
  const label =
    lead.source === "contact" ? "Contact form message" : "Book a demo request";

  return `
    <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px">
      <h2 style="color:#0b3d91;margin:0 0 16px">${label}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;color:#334155">
        <tr><td style="padding:8px 0;font-weight:600;width:140px">Name</td><td>${escapeHtml(lead.fullName)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:600">Email</td><td><a href="mailto:${escapeHtml(lead.email)}">${escapeHtml(lead.email)}</a></td></tr>
        <tr><td style="padding:8px 0;font-weight:600">Topic</td><td>${escapeHtml(lead.topic)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:600">Company</td><td>${escapeHtml(lead.companyName)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:600">Phone</td><td>${escapeHtml(lead.phone)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:600">Team size</td><td>${escapeHtml(lead.employeeCount)}</td></tr>
      </table>
      <div style="margin-top:20px;padding:16px;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0">
        <p style="margin:0 0 8px;font-weight:600;color:#0f172a">Message</p>
        <p style="margin:0;white-space:pre-wrap;line-height:1.5">${escapeHtml(lead.message)}</p>
      </div>
      <p style="margin-top:20px;font-size:12px;color:#94a3b8">Sent from EmpHCM marketing site · ${new Date().toISOString()}</p>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
