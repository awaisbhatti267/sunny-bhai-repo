import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { isChannelMember, markChannelRead } from "@/lib/community";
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
      select: { id: true },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");

    if (!(await isChannelMember(channelId, tenant.userId))) {
      return apiError("Join this channel to view messages", 403, "FORBIDDEN");
    }

    const { searchParams } = new URL(req.url);
    const after = searchParams.get("after");
    const limitRaw = Number(searchParams.get("limit") || "80");
    const take = Math.min(Math.max(Number.isFinite(limitRaw) ? limitRaw : 80, 1), 150);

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
        await markChannelRead(channelId, tenant.userId);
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

    await markChannelRead(channelId, tenant.userId);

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
      select: { id: true },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");

    if (!(await isChannelMember(channelId, tenant.userId))) {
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

    await markChannelRead(channelId, tenant.userId);

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({ success: true, message });
  } catch (err) {
    return serverError("community-messages", err, "Failed to send message");
  }
}
