import { NextResponse } from "next/server";
import {
  contactInboxEmail,
  inboundLeadSchema,
  leadNotificationHtml,
} from "@/lib/lead-notify";
import { sendEmail, isMailConfigured } from "@/lib/mail";
import { parseBody, serverError } from "@/lib/validate";

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, inboundLeadSchema);
    if (!parsed.ok) return parsed.error;

    const lead = parsed.data;
    const inbox = contactInboxEmail();

    console.log("[LEAD_CAPTURE]", {
      source: lead.source,
      fullName: lead.fullName,
      email: lead.email,
      topic: lead.topic,
      companyName: lead.companyName,
      timestamp: new Date().toISOString(),
    });

    const subjectPrefix =
      lead.source === "contact" ? "Contact" : "Demo request";
    const mail = await sendEmail({
      to: inbox,
      replyTo: lead.email,
      subject: `[EmpHCM ${subjectPrefix}] ${lead.topic} — ${lead.fullName}`,
      html: leadNotificationHtml(lead),
    });

    if (!mail.ok) {
      console.error("[LEAD_CAPTURE] email failed:", mail.error);
      if (isMailConfigured()) {
        return NextResponse.json(
          {
            error:
              mail.error ||
              "Could not send your message. Please email us directly.",
            code: "SERVER_ERROR",
          },
          { status: 503 }
        );
      }
    }

    const successMessage =
      lead.source === "contact"
        ? "Thank you! We received your message and will respond within one business day."
        : "Thank you! Our team will contact you within 2 business hours.";

    return NextResponse.json({
      success: true,
      message: successMessage,
      lead: {
        companyName: lead.companyName,
        contactName: lead.fullName,
      },
    });
  } catch (err: unknown) {
    return serverError("leads", err, "Failed to submit your message");
  }
}
