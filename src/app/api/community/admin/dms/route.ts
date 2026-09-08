import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { PEOPLE_SELECT, peopleDisplayName, peoplePosition } from "@/lib/community-dm";
import { serverError } from "@/lib/validate";

/** SUPER_ADMIN: list every 1:1 DM in the company (not only own chats). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  try {
    const conversations = await db.directConversation.findMany({
      where: { companyId: tenant.companyId },
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: {
        id: true,
        updatedAt: true,
        createdAt: true,
        members: {
          include: { user: { select: PEOPLE_SELECT } },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            body: true,
            createdAt: true,
            authorId: true,
            author: { select: { id: true, name: true } },
          },
        },
        _count: { select: { messages: true } },
      },
    });

    const items = conversations.map((c) => {
      const participants = c.members.map((m) => ({
        userId: m.user.id,
        name: peopleDisplayName(m.user),
        avatar: m.user.avatar,
        role: m.user.role,
        position: peoplePosition(m.user),
        department: m.user.employee?.department?.name ?? null,
      }));
      const last = c.messages[0] ?? null;
      return {
        id: c.id,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        messageCount: c._count.messages,
        participants,
        title: participants.map((p) => p.name).join(" ↔ ") || "Conversation",
        lastMessage: last
          ? {
              id: last.id,
              body: last.body,
              createdAt: last.createdAt,
              authorId: last.authorId,
              authorName: last.author.name || "User",
            }
          : null,
      };
    });

    return Response.json({
      success: true,
      total: items.length,
      conversations: items,
    });
  } catch (err) {
    return serverError("community-admin-dms", err, "Failed to load all conversations");
  }
}
