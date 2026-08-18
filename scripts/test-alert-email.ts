/**
 * One-off: create a due alert + email all company recipients (tests Resend).
 * Run: npx ts-node --project tsconfig.seed.json scripts/test-alert-email.ts
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnv() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    /* ignore */
  }
}

async function main() {
  loadEnv();
  const { sendEmail, isMailConfigured } = await import("../src/lib/mail");
  const prisma = new PrismaClient();

  console.log("Mail configured:", isMailConfigured());
  console.log(
    "EMAIL_FROM:",
    process.env.EMAIL_FROM || "(default onboarding@resend.dev)"
  );
  console.log(
    "RESEND_API_KEY:",
    process.env.RESEND_API_KEY ? "present" : "MISSING"
  );

  try {
    const company = await prisma.company.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true },
    });
    if (!company) throw new Error("No company found");

    const employees = await prisma.employee.findMany({
      where: { status: "ACTIVE", user: { companyId: company.id } },
      select: {
        email: true,
        firstName: true,
        lastName: true,
        user: { select: { email: true, isActive: true } },
      },
      take: 20,
    });

    const recipients = new Set<string>();
    for (const e of employees) {
      const addr = (e.user?.isActive !== false && e.user?.email) || e.email;
      if (addr?.includes("@")) recipients.add(addr.trim().toLowerCase());
    }
    if (company.email?.includes("@")) {
      recipients.add(company.email.trim().toLowerCase());
    }

    console.log("Recipients (" + recipients.size + "):", [...recipients]);

    const alert = await prisma.alert.create({
      data: {
        companyId: company.id,
        type: "CUSTOM",
        title: "WorkNest email test",
        message:
          "This is a test alert from WorkNest HCM. If you received this, email delivery works.",
        targetRole: "ALL",
        scheduledAt: new Date(Date.now() - 60_000),
        isSent: false,
      },
    });
    console.log("Created alert:", alert.id);

    // Resend test mode: only the account signup email can receive mail
    const testTo = "sunnywazir61@gmail.com";
    console.log("Sending TEST only to:", testTo);

    const result = await sendEmail({
      to: testTo,
      subject: `[WorkNest] Test alert — ${company.name}`,
      html: `<div style="font-family:system-ui,sans-serif">
        <h2>WorkNest email test</h2>
        <p>${alert.message}</p>
        <p style="color:#64748b;font-size:12px">Alert id: ${alert.id}</p>
      </div>`,
    });

    console.log("Send result:", JSON.stringify(result, null, 2));

    if (result.ok && !result.mocked) {
      await prisma.alert.update({
        where: { id: alert.id },
        data: { isSent: true, sentAt: new Date() },
      });
      console.log("Alert marked as sent.");
    } else {
      console.log(
        "NOT marked sent — fix mail error above. With onboarding@resend.dev, Resend only delivers to your Resend signup email."
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
