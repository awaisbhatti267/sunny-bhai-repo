import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { markDmRead } from "@/lib/community-dm";
import { revalidateNotificationCache } from "@/lib/revalidate-notifications";
import { parseBody, serverError } from "@/lib/validate";
import { communityMessageSchema } from "@/lib/validators";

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

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: conversationId } = await params;
    const conv = await db.directConversation.findFirst({
      where: { id: conversationId, companyId: tenant.companyId },
      select: {
        id: true,
        members: {
          where: { userId: tenant.userId },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!conv) return apiError("Conversation not found", 404, "NOT_FOUND");
    if (!conv.members[0]) {
      return apiError("Not allowed", 403, "FORBIDDEN");
    }

    const { searchParams } = new URL(req.url);
    const after = searchParams.get("after");
    const take = 50;

    if (after) {
      const messages = await db.directMessage.findMany({
        where: {
          conversationId,
          companyId: tenant.companyId,
          createdAt: { gt: new Date(after) },
        },
        select: MESSAGE_SELECT,
        orderBy: { createdAt: "asc" },
        take,
      });
      if (messages.length > 0) {
        void markDmRead(conversationId, tenant.userId);
        void revalidateNotificationCache(tenant.companyId, tenant.userId);
      }
      return Response.json({
        success: true,
        messages,
        currentUserId: tenant.userId,
      });
    }

    const latest = await db.directMessage.findMany({
      where: { conversationId, companyId: tenant.companyId },
      select: MESSAGE_SELECT,
      orderBy: { createdAt: "desc" },
      take,
    });

    void markDmRead(conversationId, tenant.userId);
    void revalidateNotificationCache(tenant.companyId, tenant.userId);

    return Response.json({
      success: true,
      messages: latest.reverse(),
      currentUserId: tenant.userId,
    });
  } catch (err) {
    return serverError("community-dm-messages", err, "Failed to load messages");
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: conversationId } = await params;
    const conv = await db.directConversation.findFirst({
      where: { id: conversationId, companyId: tenant.companyId },
      select: {
        id: true,
        members: {
          where: { userId: tenant.userId },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!conv) return apiError("Conversation not found", 404, "NOT_FOUND");
    if (!conv.members[0]) {
      return apiError("Not allowed", 403, "FORBIDDEN");
    }

    const parsed = await parseBody(req, communityMessageSchema);
    if (!parsed.ok) return parsed.error;

    const [message] = await Promise.all([
      db.directMessage.create({
        data: {
          companyId: tenant.companyId,
          conversationId,
          authorId: tenant.userId,
          body: parsed.data.body,
        },
        select: MESSAGE_SELECT,
      }),
      db.directConversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    void markDmRead(conversationId, tenant.userId);
    void revalidateNotificationCache(tenant.companyId, tenant.userId);

    return Response.json({ success: true, message });
  } catch (err) {
    return serverError("community-dm-messages", err, "Failed to send message");
  }
}
