import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { serverError } from "@/lib/validate";

/** SUPER_ADMIN: delete an entire DM conversation (all messages cascade). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  try {
    const { id } = await params;
    const existing = await db.directConversation.findFirst({
      where: { id, companyId: tenant.companyId },
      select: { id: true, _count: { select: { messages: true } } },
    });
    if (!existing) return apiError("Conversation not found", 404, "NOT_FOUND");

    await db.directConversation.delete({ where: { id } });
    return Response.json({
      success: true,
      deletedId: id,
      deletedMessages: existing._count.messages,
    });
  } catch (err) {
    return serverError("community-dms/[id]", err, "Failed to delete conversation");
  }
}
