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

  let creatorId = actorUserId;
  const actor = await db.user.findFirst({
    where: { id: actorUserId, companyId },
    select: { id: true },
  });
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

  let general = await db.communityChannel.findUnique({
    where: { companyId_slug: { companyId, slug: "general" } },
  });

  if (!general) {
    general = await db.communityChannel.create({
      data: {
        companyId,
        name: "general",
        slug: "general",
        description: "Company-wide announcements and chat",
        type: "GENERAL",
        createdById: creatorId,
      },
    });
  }

  // Always ensure the current visitor is in #general (cheap upsert)
  await db.communityChannelMember.createMany({
    data: [{ channelId: general.id, userId: actorUserId }],
    skipDuplicates: true,
  });

  // Full sync (all members + dept channels + orphan migrate) at most every 5 min
  if (recentlyEnsured) return;

  const users = await db.user.findMany({
    where: { companyId, isActive: true },
    select: { id: true },
  });
  if (users.length) {
    await db.communityChannelMember.createMany({
      data: users.map((u) => ({
        channelId: general!.id,
        userId: u.id,
      })),
      skipDuplicates: true,
    });
  }

  await db.communityMessage.updateMany({
    where: { companyId, channelId: null },
    data: { channelId: general.id },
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

/** List company channels with join state, last activity, and unread counts. */
export async function listCommunityChannels(
  companyId: string,
  userId: string
): Promise<CommunityChannelListItem[]> {
  const channels = await db.communityChannel.findMany({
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
        select: { id: true, lastReadAt: true },
        take: 1,
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
    },
  });

  const rank = (t: string) =>
    t === "GENERAL" ? 0 : t === "DEPARTMENT" ? 1 : 2;

  // One unread query per joined channel still — but only for joined ones, in parallel
  const joined = channels.filter((c) => c.members[0]);
  const unreadMap = new Map<string, number>();
  if (joined.length) {
    const counts = await Promise.all(
      joined.map((c) =>
        db.communityMessage.count({
          where: {
            channelId: c.id,
            companyId,
            createdAt: { gt: c.members[0]!.lastReadAt },
            authorId: { not: userId },
          },
        })
      )
    );
    joined.forEach((c, i) => unreadMap.set(c.id, counts[i] ?? 0));
  }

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
      unreadCount: unreadMap.get(c.id) ?? 0,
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
  const [channelMembers, dmMembers] = await Promise.all([
    db.communityChannelMember.findMany({
      where: { userId, channel: { companyId } },
      select: { channelId: true, lastReadAt: true },
    }),
    db.directConversationMember.findMany({
      where: { userId, conversation: { companyId } },
      select: { conversationId: true, lastReadAt: true },
    }),
  ]);

  const channelCounts = await Promise.all(
    channelMembers.map((m) =>
      db.communityMessage.count({
        where: {
          channelId: m.channelId,
          companyId,
          createdAt: { gt: m.lastReadAt },
          authorId: { not: userId },
        },
      })
    )
  );
  const dmCounts = await Promise.all(
    dmMembers.map((m) =>
      db.directMessage.count({
        where: {
          conversationId: m.conversationId,
          companyId,
          createdAt: { gt: m.lastReadAt },
          authorId: { not: userId },
        },
      })
    )
  );

  return (
    channelCounts.reduce((a, b) => a + b, 0) +
    dmCounts.reduce((a, b) => a + b, 0)
  );
}
