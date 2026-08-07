import { db } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { notificationPrefsSchema } from "@/lib/validators";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  try {
    let pref = await db.notificationPref.findUnique({
      where: { userId: session!.user.id },
    });
    if (!pref) {
      pref = await db.notificationPref.create({
        data: { userId: session!.user.id },
      });
    }
    return Response.json({ success: true, prefs: pref });
  } catch (err) {
    return serverError("notifications/prefs", err, "Failed to load preferences");
  }
}

export async function PUT(req: Request) {
  const { session, error } = await requireSession();
  if (error) return error;

  try {
    const parsed = await parseBody(req, notificationPrefsSchema);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;

    const data = {
      emailEnabled: body.emailEnabled ?? undefined,
      birthday: body.birthday ?? undefined,
      anniversary: body.anniversary ?? undefined,
      leaveBalance: body.leaveBalance ?? undefined,
      documentExpiry: body.documentExpiry ?? undefined,
      payroll: body.payroll ?? undefined,
    };

    const prefs = await db.notificationPref.upsert({
      where: { userId: session!.user.id },
      create: {
        userId: session!.user.id,
        emailEnabled: body.emailEnabled ?? true,
        birthday: body.birthday ?? true,
        anniversary: body.anniversary ?? true,
        leaveBalance: body.leaveBalance ?? true,
        documentExpiry: body.documentExpiry ?? true,
        payroll: body.payroll ?? true,
      },
      update: data,
    });

    return Response.json({ success: true, prefs });
  } catch (err) {
    return serverError("notifications/prefs", err, "Failed to save preferences");
  }
}
