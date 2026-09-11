import { db } from "@/lib/db";
import { markChannelRead, slugifyChannelName } from "@/lib/community";
import {
  findOrCreateDm,
  markDmRead,
  PEOPLE_SELECT,
  peopleDisplayName,
} from "@/lib/community-dm";
import type { ApiErrorCode } from "@/lib/api-auth";

type Fail = {
  ok: false;
  message: string;
  status: number;
  code: ApiErrorCode;
};
type Ok<T> = { ok: true; data: T };

function fail(
  message: string,
  status = 400,
  code: ApiErrorCode = "VALIDATION"
): Fail {
  return { ok: false, message, status, code };
}

export type CommunityPeer = {
  userId: string;
  name: string;
  department: string | null;
};

/** Same people search as GET /api/community/people — names only, no salary/PII dump. */
export async function findCommunityPeers(params: {
  companyId: string;
  actorUserId: string;
  q: string;
}): Promise<CommunityPeer[]> {
  const raw = params.q.trim();
  if (raw.length < 2) return [];
  const parts = raw.split(/\s+/).filter(Boolean);
  const users = await db.user.findMany({
    where: {
      companyId: params.companyId,
      isActive: true,
      id: { not: params.actorUserId },
      ...(parts.length >= 2
        ? {
            OR: [
              { name: { contains: raw, mode: "insensitive" } },
              {
                employee: {
                  firstName: { contains: parts[0], mode: "insensitive" },
                  lastName: {
                    contains: parts.slice(1).join(" "),
                    mode: "insensitive",
                  },
                },
              },
            ],
          }
        : {
            OR: [
              { name: { contains: raw, mode: "insensitive" } },
              { employee: { firstName: { contains: raw, mode: "insensitive" } } },
              { employee: { lastName: { contains: raw, mode: "insensitive" } } },
            ],
          }),
    },
    select: PEOPLE_SELECT,
    take: 8,
    orderBy: { name: "asc" },
  });
  return users.map((u) => ({
    userId: u.id,
    name: peopleDisplayName(u),
    department: u.employee?.department?.name ?? null,
  }));
}

/** Same path as POST /api/community/channels/[id]/messages (join first if needed). */
export async function postCommunityChannelMessage(params: {
  companyId: string;
  userId: string;
  channelId: string;
  body: string;
}): Promise<Ok<{ channelName: string }> | Fail> {
  const body = params.body.trim();
  if (!body) return fail("Message required");
  if (body.length > 2000) return fail("Message too long (max 2000 chars)");

  const channel = await db.communityChannel.findFirst({
    where: { id: params.channelId, companyId: params.companyId },
    select: { id: true, name: true },
  });
  if (!channel) return fail("Channel not found", 404, "NOT_FOUND");

  await db.communityChannelMember.upsert({
    where: {
      channelId_userId: { channelId: channel.id, userId: params.userId },
    },
    create: { channelId: channel.id, userId: params.userId },
    update: {},
  });

  await db.communityMessage.create({
    data: {
      companyId: params.companyId,
      channelId: channel.id,
      authorId: params.userId,
      body,
    },
    select: { id: true },
  });
  void markChannelRead(channel.id, params.userId);
  return { ok: true, data: { channelName: channel.name } };
}

export async function resolveCommunityChannel(params: {
  companyId: string;
  userId: string;
  hint: string;
}): Promise<{ id: string; name: string } | null> {
  const hint = params.hint.replace(/^#/, "").trim();
  const slug = slugifyChannelName(hint || "general");
  const channels = await db.communityChannel.findMany({
    where: { companyId: params.companyId },
    select: {
      id: true,
      name: true,
      slug: true,
      members: {
        where: { userId: params.userId },
        select: { id: true },
        take: 1,
      },
    },
    take: 40,
  });
  if (!hint) {
    return (
      channels.find((c) => c.slug === "general") ??
      channels.find((c) => c.members[0]) ??
      null
    );
  }
  const lower = hint.toLowerCase();
  return (
    channels.find((c) => c.slug === slug) ??
    channels.find((c) => c.name.toLowerCase() === lower) ??
    channels.find((c) => c.name.toLowerCase().includes(lower)) ??
    null
  );
}

/** Same path as POST /api/community/dms + POST .../messages. */
export async function sendCommunityDirectMessage(params: {
  companyId: string;
  userId: string;
  peerUserId: string;
  body: string;
}): Promise<Ok<{ peerName: string }> | Fail> {
  const body = params.body.trim();
  if (!body) return fail("Message required");
  if (body.length > 2000) return fail("Message too long (max 2000 chars)");
  let conversation;
  try {
    conversation = await findOrCreateDm(
      params.companyId,
      params.userId,
      params.peerUserId
    );
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Failed to start chat");
  }
  await Promise.all([
    db.directMessage.create({
      data: {
        companyId: params.companyId,
        conversationId: conversation.id,
        authorId: params.userId,
        body,
      },
      select: { id: true },
    }),
    db.directConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    }),
  ]);
  void markDmRead(conversation.id, params.userId);
  const peer = conversation.members.find((m) => m.userId !== params.userId)?.user;
  return {
    ok: true,
    data: { peerName: peer ? peopleDisplayName(peer) : "that person" },
  };
}
