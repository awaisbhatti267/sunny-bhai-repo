export type SendEmailParams = {
  to: string | string[];
  subject: string;
  html: string;
};

export type SendEmailResult = {
  ok: boolean;
  mocked?: boolean;
  error?: string;
};

/**
 * Mail helper — Phase 11: delivery stays mocked.
 * Even if SMTP_URL is set, transport is not implemented yet (later phase).
 * Callers must not treat mocked as real delivery for isSent flags.
 */
export async function sendEmail(
  params: SendEmailParams
): Promise<SendEmailResult> {
  const to = Array.isArray(params.to) ? params.to.join(", ") : params.to;
  const from = process.env.EMAIL_FROM || "noreply@worknest.local";
  const smtpUrl = process.env.SMTP_URL;

  if (!smtpUrl) {
    if (process.env.NODE_ENV !== "production") {
      console.log("[mail:mock]", { from, to, subject: params.subject });
    }
    return {
      ok: false,
      mocked: true,
      error: "Email not configured (set SMTP_URL). Alerts were not emailed.",
    };
  }

  // Placeholder until a real SMTP transport is wired (nodemailer, Resend, etc.)
  if (process.env.NODE_ENV !== "production") {
    console.log("[mail]", {
      from,
      to,
      subject: params.subject,
      smtpConfigured: true,
      htmlLength: params.html.length,
    });
  }
  return {
    ok: false,
    mocked: true,
    error: "SMTP transport not implemented yet. Alerts were not emailed.",
  };
}
