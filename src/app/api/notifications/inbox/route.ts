import { db } from "@/lib/db";
import { requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { z } from "zod";

const markReadSchema = z.object({
  all: z.boolean().optional(),
  ids: z.array(z.string().min(1)).max(50).optional(),
});

/** Current user's in-app inbox (salary paid, …). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const where = {
      userId: tenant.userId,
      companyId: tenant.companyId,
    };

    const [notifications, unreadCount] = await Promise.all([
      db.userNotification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          href: true,
          entityId: true,
          readAt: true,
          createdAt: true,
        },
      }),
      db.userNotification.count({
        where: { ...where, readAt: null },
      }),
    ]);

    return Response.json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (err) {
    return serverError(
      "notifications/inbox",
      err,
      "Failed to load notifications"
    );
  }
}

/** Mark one or all inbox items as read. */
export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, markReadSchema);
    if (!parsed.ok) return parsed.error;

    const now = new Date();
    const base = {
      userId: tenant.userId,
      companyId: tenant.companyId,
      readAt: null as Date | null,
    };

    if (parsed.data.all) {
      await db.userNotification.updateMany({
        where: base,
        data: { readAt: now },
      });
    } else if (parsed.data.ids?.length) {
      await db.userNotification.updateMany({
        where: { ...base, id: { in: parsed.data.ids } },
        data: { readAt: now },
      });
    }

    return Response.json({ success: true });
  } catch (err) {
    return serverError(
      "notifications/inbox",
      err,
      "Failed to update notifications"
    );
  }
}
