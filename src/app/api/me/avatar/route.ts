import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";

const schema = z.object({
  url: z.string().url("Valid image URL required").max(2000),
});

/** Set the signed-in user's profile photo (DP). Updates User + Employee avatar. */
export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, schema);
    if (!parsed.ok) return parsed.error;

    const url = parsed.data.url.trim();

    const user = await db.user.update({
      where: { id: tenant.userId },
      data: { avatar: url },
      select: { id: true, avatar: true, name: true },
    });

    await db.employee.updateMany({
      where: { userId: tenant.userId },
      data: { avatar: url },
    });

    return Response.json({ success: true, avatar: user.avatar });
  } catch (err) {
    return serverError("me-avatar", err, "Failed to update profile photo");
  }
}
