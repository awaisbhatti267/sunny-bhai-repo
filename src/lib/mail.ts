import { Resend } from "resend";
import nodemailer from "nodemailer";

export type SendEmailParams = {
  to: string | string[];
  subject: string;
  html: string;
  /** Optional BCC list (privacy-friendly blast to many employees) */
  bcc?: string | string[];
  /** Reply-To header (e.g. lead's email on contact forms) */
  replyTo?: string | string[];
};

export type SendEmailResult = {
  ok: boolean;
  mocked?: boolean;
  error?: string;
  provider?: "resend" | "smtp" | "none";
  id?: string;
};

function normalizeList(v?: string | string[]): string[] {
  if (!v) return [];
  const arr = Array.isArray(v) ? v : [v];
  return [
    ...new Set(
      arr
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes("@"))
    ),
  ];
}

/**
 * Real email delivery via Resend (preferred) or SMTP (nodemailer).
 * Set RESEND_API_KEY + EMAIL_FROM, or SMTP_URL + EMAIL_FROM.
 */
export async function sendEmail(
  params: SendEmailParams
): Promise<SendEmailResult> {
  const to = normalizeList(params.to);
  const bcc = normalizeList(params.bcc);
  const replyTo = normalizeList(params.replyTo);
  const from =
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM ||
    "EmpHCM <onboarding@resend.dev>";

  if (to.length === 0 && bcc.length === 0) {
    return { ok: false, error: "No recipient emails", provider: "none" };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      // Resend: keep `to` small; put bulk staff in bcc
      const primary =
        to.length > 0
          ? to.slice(0, 1)
          : [from.match(/<([^>]+)>/)?.[1] || "onboarding@resend.dev"];
      const restBcc = [
        ...bcc,
        ...to.slice(1),
      ];
      // Batch BCC in chunks of 40
      const chunkSize = 40;
      let lastId: string | undefined;
      if (restBcc.length === 0) {
        const { data, error } = await resend.emails.send({
          from,
          to: primary,
          replyTo: replyTo.length > 0 ? replyTo : undefined,
          subject: params.subject,
          html: params.html,
        });
        if (error) {
          return {
            ok: false,
            error: error.message,
            provider: "resend",
          };
        }
        return {
          ok: true,
          provider: "resend",
          id: data?.id,
        };
      }
      for (let i = 0; i < restBcc.length; i += chunkSize) {
        const chunk = restBcc.slice(i, i + chunkSize);
        const { data, error } = await resend.emails.send({
          from,
          to: primary,
          replyTo: replyTo.length > 0 ? replyTo : undefined,
          bcc: chunk,
          subject: params.subject,
          html: params.html,
        });
        if (error) {
          return {
            ok: false,
            error: error.message,
            provider: "resend",
          };
        }
        lastId = data?.id;
      }
      return { ok: true, provider: "resend", id: lastId };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Resend failed",
        provider: "resend",
      };
    }
  }

  const smtpUrl = process.env.SMTP_URL?.trim();
  if (smtpUrl) {
    try {
      const transporter = nodemailer.createTransport(smtpUrl);
      const info = await transporter.sendMail({
        from,
        to: to.length > 0 ? to.join(", ") : undefined,
        bcc: bcc.length > 0 ? bcc.join(", ") : undefined,
        replyTo: replyTo.length > 0 ? replyTo.join(", ") : undefined,
        subject: params.subject,
        html: params.html,
      });
      return {
        ok: true,
        provider: "smtp",
        id: typeof info.messageId === "string" ? info.messageId : undefined,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "SMTP failed",
        provider: "smtp",
      };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.log("[mail:mock]", {
      from,
      to,
      bccCount: bcc.length,
      subject: params.subject,
    });
  }

  return {
    ok: false,
    mocked: true,
    provider: "none",
    error:
      "Email is not configured. Set RESEND_API_KEY (or SMTP_URL) and EMAIL_FROM in .env",
  };
}

/** Whether a real mail provider is configured (not mock). */
export function isMailConfigured(): boolean {
  return !!(
    process.env.RESEND_API_KEY?.trim() || process.env.SMTP_URL?.trim()
  );
}
