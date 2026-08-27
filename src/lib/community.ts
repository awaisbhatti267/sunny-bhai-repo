import { db } from "@/lib/db";
import { HR_ROLES } from "@/lib/rbac";
import { isTeamLeadOrProjectManagerTitle } from "@/lib/task-scope";
import type { TenantContext } from "@/lib/tenant";

export function slugifyChannelName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/^#/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "channel";
}

export async function canCreateCommunityChannel(
  tenant: TenantContext & { companyId: string }
): Promise<boolean> {
  if (HR_ROLES.includes(tenant.role as (typeof HR_ROLES)[number])) {
    return true;
  }
  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { position: { select: { title: true } } },
  });
  return isTeamLeadOrProjectManagerTitle(me?.position?.title);
}

export async function isChannelMember(
  channelId: string,
  userId: string
): Promise<boolean> {
  const m = await db.communityChannelMember.findUnique({
    where: { channelId_userId: { channelId, userId } },
    select: { id: true },
  });
  return !!m;
}

/** Ensure #general + one channel per department; migrate orphan messages.
 * Hot path: if already ensured recently for this company, only join the actor to #general.
 */
const ensureCache = new Map<string, number>();
const ENSURE_TTL_MS = 5 * 60_000;

export async function ensureCommunityChannelsForCompany(
  companyId: string,
  actorUserId: string
): Promise<void> {
  const now = Date.now();
  const last = ensureCache.get(companyId) ?? 0;
  const recentlyEnsured = now - last < ENSURE_TTL_MS;

  const [actor, generalExisting] = await Promise.all([
    db.user.findFirst({
      where: { id: actorUserId, companyId },
      select: { id: true },
    }),
    db.communityChannel.findUnique({
      where: { companyId_slug: { companyId, slug: "general" } },
      select: { id: true },
    }),
  ]);

  let creatorId = actorUserId;
  if (!actor) {
    const admin = await db.user.findFirst({
      where: {
        companyId,
        isActive: true,
        role: { in: ["SUPER_ADMIN", "HR_MANAGER", "HR"] },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (!admin) return;
    creatorId = admin.id;
  }

  let generalId = generalExisting?.id;
  if (!generalId) {
    const created = await db.communityChannel.create({
      data: {
        companyId,
        name: "general",
        slug: "general",
        description: "Company-wide announcements and chat",
        type: "GENERAL",
        createdById: creatorId,
      },
      select: { id: true },
    });
    generalId = created.id;
  }

  await db.communityChannelMember.createMany({
    data: [{ channelId: generalId, userId: actorUserId }],
    skipDuplicates: true,
  });

  if (recentlyEnsured) return;

  const users = await db.user.findMany({
    where: { companyId, isActive: true },
    select: { id: true },
  });
  if (users.length) {
    await db.communityChannelMember.createMany({
      data: users.map((u) => ({
        channelId: generalId!,
        userId: u.id,
      })),
      skipDuplicates: true,
    });
  }

  await db.communityMessage.updateMany({
    where: { companyId, channelId: null },
    data: { channelId: generalId },
  });

  const departments = await db.department.findMany({
    where: { companyId, isActive: true },
    select: { id: true, name: true, code: true },
  });

  const existingDept = await db.communityChannel.findMany({
    where: { companyId, type: "DEPARTMENT" },
    select: { slug: true },
  });
  const existingSlugs = new Set(existingDept.map((c) => c.slug));

  const missing = departments.filter((dept) => {
    const slug = slugifyChannelName(dept.code || dept.name);
    return !existingSlugs.has(slug);
  });

  if (missing.length) {
    await db.communityChannel.createMany({
      data: missing.map((dept) => ({
        companyId,
        name: dept.name,
        slug: slugifyChannelName(dept.code || dept.name),
        description: `${dept.name} department channel`,
        type: "DEPARTMENT",
        departmentId: dept.id,
        createdById: creatorId,
      })),
      skipDuplicates: true,
    });
  }

  ensureCache.set(companyId, now);
}

export type CommunityChannelListItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  type: string;
  departmentId: string | null;
  createdById: string;
  createdAt: string;
  memberCount: number;
  joined: boolean;
  lastActivityAt: string | null;
  unreadCount: number;
};

export async function markChannelRead(channelId: string, userId: string) {
  await db.communityChannelMember.updateMany({
    where: { channelId, userId },
    data: { lastReadAt: new Date() },
  });
}

/** One SQL group-by instead of N count queries. */
async function channelUnreadById(
  companyId: string,
  userId: string
): Promise<Map<string, number>> {
  const rows = await db.$queryRaw<Array<{ channelId: string; cnt: number }>>`
    SELECT m."channelId" AS "channelId", COUNT(*)::int AS cnt
    FROM "CommunityMessage" m
    INNER JOIN "CommunityChannelMember" mem
      ON mem."channelId" = m."channelId" AND mem."userId" = ${userId}
    WHERE m."companyId" = ${companyId}
      AND m."authorId" <> ${userId}
      AND m."createdAt" > mem."lastReadAt"
    GROUP BY m."channelId"
  `;
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.channelId, Number(r.cnt) || 0);
  return map;
}

async function dmUnreadTotal(companyId: string, userId: string): Promise<number> {
  const rows = await db.$queryRaw<Array<{ cnt: number }>>`
    SELECT COUNT(*)::int AS cnt
    FROM "DirectMessage" m
    INNER JOIN "DirectConversationMember" mem
      ON mem."conversationId" = m."conversationId" AND mem."userId" = ${userId}
    INNER JOIN "DirectConversation" c
      ON c.id = m."conversationId"
    WHERE m."companyId" = ${companyId}
      AND c."companyId" = ${companyId}
      AND m."authorId" <> ${userId}
      AND m."createdAt" > mem."lastReadAt"
  `;
  return Number(rows[0]?.cnt) || 0;
}

/** List company channels with join state, last activity, and unread counts. */
export async function listCommunityChannels(
  companyId: string,
  userId: string
): Promise<CommunityChannelListItem[]> {
  const [channels, unreadMap] = await Promise.all([
    db.communityChannel.findMany({
      where: { companyId },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        type: true,
        departmentId: true,
        createdById: true,
        createdAt: true,
        _count: { select: { members: true } },
        members: {
          where: { userId },
          select: { id: true },
          take: 1,
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
      },
    }),
    channelUnreadById(companyId, userId),
  ]);

  const rank = (t: string) =>
    t === "GENERAL" ? 0 : t === "DEPARTMENT" ? 1 : 2;

  const items: CommunityChannelListItem[] = channels.map((c) => {
    const membership = c.members[0];
    const lastAt = c.messages[0]?.createdAt ?? null;
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      type: c.type,
      departmentId: c.departmentId,
      createdById: c.createdById,
      createdAt: c.createdAt.toISOString(),
      memberCount: c._count.members,
      joined: !!membership,
      lastActivityAt: (lastAt ?? c.createdAt).toISOString(),
      unreadCount: membership ? unreadMap.get(c.id) ?? 0 : 0,
    };
  });

  items.sort((a, b) => {
    if (a.joined && b.joined) {
      return (
        +new Date(b.lastActivityAt || 0) - +new Date(a.lastActivityAt || 0) ||
        a.name.localeCompare(b.name)
      );
    }
    if (a.joined !== b.joined) return a.joined ? -1 : 1;
    return rank(a.type) - rank(b.type) || a.name.localeCompare(b.name);
  });

  return items;
}

/** Total unread channel + DM messages for sidebar / top bell badges. */
export async function countCommunityUnread(
  companyId: string,
  userId: string
): Promise<number> {
  const [byChannel, dmTotal] = await Promise.all([
    channelUnreadById(companyId, userId),
    dmUnreadTotal(companyId, userId),
  ]);
  let channelTotal = 0;
  for (const n of byChannel.values()) channelTotal += n;
  return channelTotal + dmTotal;
}

/** Per-conversation unread for DM list (one query). */
export async function dmUnreadByConversation(
  companyId: string,
  userId: string
): Promise<Map<string, number>> {
  const rows = await db.$queryRaw<
    Array<{ conversationId: string; cnt: number }>
  >`
    SELECT m."conversationId" AS "conversationId", COUNT(*)::int AS cnt
    FROM "DirectMessage" m
    INNER JOIN "DirectConversationMember" mem
      ON mem."conversationId" = m."conversationId" AND mem."userId" = ${userId}
    INNER JOIN "DirectConversation" c
      ON c.id = m."conversationId"
    WHERE m."companyId" = ${companyId}
      AND c."companyId" = ${companyId}
      AND m."authorId" <> ${userId}
      AND m."createdAt" > mem."lastReadAt"
    GROUP BY m."conversationId"
  `;
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.conversationId, Number(r.cnt) || 0);
  return map;
}
