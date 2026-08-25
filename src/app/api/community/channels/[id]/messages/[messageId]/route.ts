import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { isChannelMember } from "@/lib/community";
import { parseBody, serverError } from "@/lib/validate";
import { communityMessageSchema } from "@/lib/validators";

const EDIT_WINDOW_MS = 10 * 60 * 1000;

const MESSAGE_SELECT = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  channelId: true,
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
    const { id: channelId, messageId } = await params;
    if (!(await isChannelMember(channelId, tenant.userId))) {
      return apiError("Join this channel to edit messages", 403, "FORBIDDEN");
    }

    const parsed = await parseBody(req, communityMessageSchema);
    if (!parsed.ok) return parsed.error;

    const existing = await db.communityMessage.findFirst({
      where: {
        id: messageId,
        channelId,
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

    const message = await db.communityMessage.update({
      where: { id: messageId },
      data: { body: parsed.data.body },
      select: MESSAGE_SELECT,
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({ success: true, message });
  } catch (err) {
    return serverError("community-messages", err, "Failed to update message");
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

    const { id: channelId, messageId } = await params;
    const existing = await db.communityMessage.findFirst({
      where: {
        id: messageId,
        channelId,
        companyId: tenant.companyId,
      },
      select: { id: true },
    });
    if (!existing) return apiError("Message not found", 404, "NOT_FOUND");

    await db.communityMessage.delete({ where: { id: messageId } });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({ success: true });
  } catch (err) {
    return serverError("community-messages", err, "Failed to delete message");
  }
}
