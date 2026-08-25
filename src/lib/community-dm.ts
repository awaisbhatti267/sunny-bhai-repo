import { db } from "@/lib/db";

export function dmPairKey(userIdA: string, userIdB: string): string {
  return [userIdA, userIdB].sort().join(":");
}

export const PEOPLE_SELECT = {
  id: true,
  name: true,
  avatar: true,
  role: true,
  employee: {
    select: {
      firstName: true,
      lastName: true,
      position: { select: { title: true } },
      department: { select: { name: true } },
    },
  },
} as const;

export type PeopleUser = {
  id: string;
  name: string | null;
  avatar: string | null;
  role: string;
  employee: {
    firstName: string;
    lastName: string;
    position: { title: string };
    department: { name: string };
  } | null;
};

export function peopleDisplayName(u: PeopleUser): string {
  if (u.employee) {
    return `${u.employee.firstName} ${u.employee.lastName}`.trim();
  }
  return u.name?.trim() || "User";
}

export function peoplePosition(u: PeopleUser): string {
  return u.employee?.position?.title || u.role.replace(/_/g, " ");
}

export async function isDmMember(
  conversationId: string,
  userId: string
): Promise<boolean> {
  const m = await db.directConversationMember.findUnique({
    where: {
      conversationId_userId: { conversationId, userId },
    },
    select: { id: true },
  });
  return !!m;
}

/** Find or create a 1:1 DM between two users in the same company. */
export async function findOrCreateDm(
  companyId: string,
  userId: string,
  peerUserId: string
) {
  if (userId === peerUserId) {
    throw new Error("Cannot message yourself");
  }

  const peer = await db.user.findFirst({
    where: { id: peerUserId, companyId, isActive: true },
    select: { id: true },
  });
  if (!peer) {
    throw new Error("User not found in your company");
  }

  const pairKey = dmPairKey(userId, peerUserId);
  let conversation = await db.directConversation.findUnique({
    where: { companyId_pairKey: { companyId, pairKey } },
    include: {
      members: {
        include: { user: { select: PEOPLE_SELECT } },
      },
    },
  });

  if (!conversation) {
    conversation = await db.directConversation.create({
      data: {
        companyId,
        pairKey,
        members: {
          create: [{ userId }, { userId: peerUserId }],
        },
      },
      include: {
        members: {
          include: { user: { select: PEOPLE_SELECT } },
        },
      },
    });
  }

  return conversation;
}

export async function markDmRead(conversationId: string, userId: string) {
  await db.directConversationMember.updateMany({
    where: { conversationId, userId },
    data: { lastReadAt: new Date() },
  });
}
