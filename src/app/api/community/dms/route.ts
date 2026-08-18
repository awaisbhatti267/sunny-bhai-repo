import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  findOrCreateDm,
  PEOPLE_SELECT,
  peopleDisplayName,
  peoplePosition,
} from "@/lib/community-dm";
import { parseBody, serverError } from "@/lib/validate";
import { z } from "zod";

const createDmSchema = z.object({
  peerUserId: z.string().min(1, "Select a person"),
});

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const memberships = await db.directConversationMember.findMany({
      where: { userId: tenant.userId },
      select: {
        lastReadAt: true,
        conversation: {
          select: {
            id: true,
            updatedAt: true,
            members: {
              where: { userId: { not: tenant.userId } },
              take: 1,
              include: { user: { select: PEOPLE_SELECT } },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { body: true, createdAt: true, authorId: true },
            },
          },
        },
      },
      orderBy: { conversation: { updatedAt: "desc" } },
      take: 40,
    });

    const conversations = (
      await Promise.all(
        memberships.map(async (m) => {
          const peer = m.conversation.members[0]?.user;
          if (!peer) return null;
          const last = m.conversation.messages[0] ?? null;
          const unreadCount = await db.directMessage.count({
            where: {
              conversationId: m.conversation.id,
              createdAt: { gt: m.lastReadAt },
              authorId: { not: tenant.userId },
            },
          });
          return {
            id: m.conversation.id,
            updatedAt: m.conversation.updatedAt,
            unreadCount,
            peer: {
              userId: peer.id,
              name: peopleDisplayName(peer),
              avatar: peer.avatar,
              role: peer.role,
              position: peoplePosition(peer),
              department: peer.employee?.department?.name ?? null,
            },
            lastMessage: last
              ? {
                  body: last.body,
                  createdAt: last.createdAt,
                  authorId: last.authorId,
                }
              : null,
          };
        })
      )
    ).filter(Boolean);

    const unreadTotal = conversations.reduce(
      (sum, c) => sum + (c?.unreadCount ?? 0),
      0
    );

    return Response.json({ success: true, unreadTotal, conversations });
  } catch (err) {
    return serverError("community-dms", err, "Failed to load conversations");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, createDmSchema);
    if (!parsed.ok) return parsed.error;

    let conversation;
    try {
      conversation = await findOrCreateDm(
        tenant.companyId,
        tenant.userId,
        parsed.data.peerUserId
      );
    } catch (e) {
      return apiError(
        e instanceof Error ? e.message : "Failed to start chat",
        400,
        "VALIDATION"
      );
    }

    const peer = conversation.members.find(
      (m) => m.userId !== tenant.userId
    )?.user;

    return Response.json({
      success: true,
      conversation: {
        id: conversation.id,
        peer: peer
          ? {
              userId: peer.id,
              name: peopleDisplayName(peer),
              avatar: peer.avatar,
              role: peer.role,
              position: peoplePosition(peer),
              department: peer.employee?.department?.name ?? null,
            }
          : null,
      },
    });
  } catch (err) {
    return serverError("community-dms", err, "Failed to start conversation");
  }
}
