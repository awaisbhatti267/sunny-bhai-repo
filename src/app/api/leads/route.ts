import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, serverError } from "@/lib/validate";

const leadCaptureSchema = z.object({
  fullName: z.string().min(2, "Full name is required").max(100),
  email: z.string().email("Valid work email is required"),
  companyName: z.string().min(2, "Company name is required").max(120),
  phone: z.string().min(7, "Valid phone number is required").max(25),
  employeeCount: z.string().default("1-50"),
  primaryNeed: z.string().optional().default("Full HCM Platform"),
  message: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, leadCaptureSchema);
    if (!parsed.ok) return parsed.error;

    const lead = parsed.data;

    // Log the lead for sales followup (can also integrate with CRM / email / Webhook)
    console.log("[LEAD_CAPTURE] New Book-a-Demo request received:", {
      fullName: lead.fullName,
      email: lead.email,
      companyName: lead.companyName,
      phone: lead.phone,
      employeeCount: lead.employeeCount,
      primaryNeed: lead.primaryNeed,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: "Thank you! Our enterprise solution specialist will contact you within 2 business hours.",
      lead: {
        companyName: lead.companyName,
        contactName: lead.fullName,
      },
    });
  } catch (err: unknown) {
    return serverError("leads", err, "Failed to submit demo request");
  }
}
