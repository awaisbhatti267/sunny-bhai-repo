import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { isDmMember } from "@/lib/community-dm";
import { parseBody, serverError } from "@/lib/validate";
import { communityMessageSchema } from "@/lib/validators";

const EDIT_WINDOW_MS = 10 * 60 * 1000;

const MESSAGE_SELECT = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  conversationId: true,
  author: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatar: true,
    },
  },
} as const;

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: conversationId, messageId } = await params;
    if (!(await isDmMember(conversationId, tenant.userId))) {
      return apiError("Not allowed", 403, "FORBIDDEN");
    }

    const parsed = await parseBody(req, communityMessageSchema);
    if (!parsed.ok) return parsed.error;

    const existing = await db.directMessage.findFirst({
      where: {
        id: messageId,
        conversationId,
        companyId: tenant.companyId,
      },
      select: { id: true, authorId: true, createdAt: true },
    });
    if (!existing) return apiError("Message not found", 404, "NOT_FOUND");
    if (existing.authorId !== tenant.userId) {
      return apiError("You can only edit your own messages", 403, "FORBIDDEN");
    }
    if (Date.now() - existing.createdAt.getTime() > EDIT_WINDOW_MS) {
      return apiError(
        "Messages can only be edited within 10 minutes of sending",
        403,
        "FORBIDDEN"
      );
    }

    const message = await db.directMessage.update({
      where: { id: messageId },
      data: { body: parsed.data.body },
      select: MESSAGE_SELECT,
    });

    return Response.json({ success: true, message });
  } catch (err) {
    return serverError("community-dm-messages", err, "Failed to update");
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    if (tenant.role !== "SUPER_ADMIN") {
      return apiError("Only admin can delete messages", 403, "FORBIDDEN");
    }

    const { id: conversationId, messageId } = await params;
    const existing = await db.directMessage.findFirst({
      where: {
        id: messageId,
        conversationId,
        companyId: tenant.companyId,
      },
      select: { id: true },
    });
    if (!existing) return apiError("Message not found", 404, "NOT_FOUND");

    await db.directMessage.delete({ where: { id: messageId } });
    return Response.json({ success: true });
  } catch (err) {
    return serverError("community-dm-messages", err, "Failed to delete");
  }
}
