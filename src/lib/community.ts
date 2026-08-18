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

/** Ensure #general + one channel per department; migrate orphan messages. */
export async function ensureCommunityChannelsForCompany(
  companyId: string,
  actorUserId: string
): Promise<void> {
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
        role: { in: ["SUPER_ADMIN", "HR_MANAGER"] },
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

  // Auto-join all active users to #general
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

  // Migrate messages without channelId into #general
  await db.communityMessage.updateMany({
    where: { companyId, channelId: null },
    data: { channelId: general.id },
  });

  const departments = await db.department.findMany({
    where: { companyId, isActive: true },
    select: { id: true, name: true, code: true },
  });

  for (const dept of departments) {
    const slug = slugifyChannelName(dept.code || dept.name);
    const existing = await db.communityChannel.findUnique({
      where: { companyId_slug: { companyId, slug } },
    });
    if (existing) continue;
    await db.communityChannel.create({
      data: {
        companyId,
        name: dept.name,
        slug,
        description: `${dept.name} department channel`,
        type: "DEPARTMENT",
        departmentId: dept.id,
        createdById: creatorId,
      },
    });
  }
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

  const items: CommunityChannelListItem[] = await Promise.all(
    channels.map(async (c) => {
      const membership = c.members[0];
      const lastAt = c.messages[0]?.createdAt ?? null;
      let unreadCount = 0;
      if (membership) {
        unreadCount = await db.communityMessage.count({
          where: {
            channelId: c.id,
            companyId,
            createdAt: { gt: membership.lastReadAt },
            authorId: { not: userId },
          },
        });
      }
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
        unreadCount,
      };
    })
  );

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
