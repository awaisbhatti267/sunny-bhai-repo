import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { apiError } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { registerSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, registerSchema);
    if (!parsed.ok) return parsed.error;

    const {
      companyName,
      industry,
      size,
      country,
      city,
      phone,
      email,
      website,
      adminName,
      adminEmail,
      adminPassword,
    } = parsed.data;

    const existing = await db.user.findUnique({ where: { email: adminEmail } });
    if (existing) {
      return apiError("An account with this email already exists", 400, "VALIDATION");
    }

    const slug =
      companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") +
      "-" +
      Date.now();
    const hashed = await bcrypt.hash(adminPassword, 12);

    const company = await db.$transaction(async (tx) => {
      const co = await tx.company.create({
        data: {
          name: companyName,
          slug,
          industry: industry || "General",
          size: size || "1-50",
          country: country || "Pakistan",
          city: city || null,
          phone: phone || null,
          email,
          website: website || null,
          currency: "PKR",
          workingHours: 8,
          timezone: "Asia/Karachi",
          plan: "TRIAL",
        },
      });

      await tx.user.create({
        data: {
          name: adminName,
          email: adminEmail,
          password: hashed,
          role: "SUPER_ADMIN",
          companyId: co.id,
        },
      });

      const depts = await Promise.all([
        tx.department.create({
          data: {
            companyId: co.id,
            name: "Human Resources",
            code: "HR",
            description: "HR department",
          },
        }),
        tx.department.create({
          data: {
            companyId: co.id,
            name: "Engineering",
            code: "ENG",
            description: "Engineering team",
          },
        }),
        tx.department.create({
          data: {
            companyId: co.id,
            name: "Finance",
            code: "FIN",
            description: "Finance team",
          },
        }),
      ]);

      await tx.leaveType.createMany({
        data: [
          {
            companyId: co.id,
            name: "Annual Leave",
            code: "AL",
            allowedDays: 21,
            isPaid: true,
          },
          {
            companyId: co.id,
            name: "Sick Leave",
            code: "SL",
            allowedDays: 10,
            isPaid: true,
          },
          {
            companyId: co.id,
            name: "Casual Leave",
            code: "CL",
            allowedDays: 7,
            isPaid: true,
          },
        ],
      });

      await tx.position.create({
        data: {
          companyId: co.id,
          title: "General Employee",
          code: "GEN-EMP",
          departmentId: depts[0].id,
          level: "MID",
        },
      });

      return co;
    });

    return NextResponse.json({ success: true, companyId: company.id });
  } catch (err: unknown) {
    return serverError("register", err, "Registration failed");
  }
}
