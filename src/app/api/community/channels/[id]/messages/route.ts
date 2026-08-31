import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { markChannelRead } from "@/lib/community";
import { revalidateNotificationCache } from "@/lib/revalidate-notifications";
import { parseBody, serverError } from "@/lib/validate";
import { communityMessageSchema } from "@/lib/validators";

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

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: channelId } = await params;
    const channel = await db.communityChannel.findFirst({
      where: { id: channelId, companyId: tenant.companyId },
      select: {
        id: true,
        members: {
          where: { userId: tenant.userId },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");
    if (!channel.members[0]) {
      return apiError("Join this channel to view messages", 403, "FORBIDDEN");
    }

    const { searchParams } = new URL(req.url);
    const after = searchParams.get("after");
    const limitRaw = Number(searchParams.get("limit") || "50");
    const take = Math.min(
      Math.max(Number.isFinite(limitRaw) ? limitRaw : 50, 1),
      100
    );

    if (after) {
      const messages = await db.communityMessage.findMany({
        where: {
          companyId: tenant.companyId,
          channelId,
          createdAt: { gt: new Date(after) },
        },
        select: MESSAGE_SELECT,
        orderBy: { createdAt: "asc" },
        take,
      });
      if (messages.length > 0) {
        void markChannelRead(channelId, tenant.userId);
        void revalidateNotificationCache(tenant.companyId, tenant.userId);
      }
      return Response.json({
        success: true,
        messages,
        currentUserId: tenant.userId,
      });
    }

    const latest = await db.communityMessage.findMany({
      where: { companyId: tenant.companyId, channelId },
      select: MESSAGE_SELECT,
      orderBy: { createdAt: "desc" },
      take,
    });

    // Don't block response on read receipt; invalidate notification cache
    void markChannelRead(channelId, tenant.userId);
    void revalidateNotificationCache(tenant.companyId, tenant.userId);

    return Response.json({
      success: true,
      messages: latest.reverse(),
      currentUserId: tenant.userId,
    });
  } catch (err) {
    return serverError("community-messages", err, "Failed to load messages");
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: channelId } = await params;
    const channel = await db.communityChannel.findFirst({
      where: { id: channelId, companyId: tenant.companyId },
      select: {
        id: true,
        members: {
          where: { userId: tenant.userId },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");
    if (!channel.members[0]) {
      return apiError("Join this channel to post messages", 403, "FORBIDDEN");
    }

    const parsed = await parseBody(req, communityMessageSchema);
    if (!parsed.ok) return parsed.error;

    const message = await db.communityMessage.create({
      data: {
        companyId: tenant.companyId,
        channelId,
        authorId: tenant.userId,
        body: parsed.data.body,
      },
      select: MESSAGE_SELECT,
    });

    void markChannelRead(channelId, tenant.userId);
    void revalidateNotificationCache(tenant.companyId, tenant.userId);

    return Response.json({ success: true, message });
  } catch (err) {
    return serverError("community-messages", err, "Failed to send message");
  }
}
