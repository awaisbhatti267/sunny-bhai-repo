import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  canCreateCommunityChannel,
  ensureCommunityChannelsForCompany,
  listCommunityChannels,
  slugifyChannelName,
} from "@/lib/community";
import { parseBody, serverError } from "@/lib/validate";
import { z } from "zod";

const createChannelSchema = z.object({
  name: z.string().trim().min(2, "Channel name required").max(48),
  description: z.string().trim().max(200).optional().nullable(),
});

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { searchParams } = new URL(req.url);
    // Client refresh: skip ensure (SSR already bootstrapped)
    if (searchParams.get("fast") !== "1") {
      await ensureCommunityChannelsForCompany(tenant.companyId, tenant.userId);
    }

    const [channels, canCreate] = await Promise.all([
      listCommunityChannels(tenant.companyId, tenant.userId),
      canCreateCommunityChannel(tenant),
    ]);
    const unreadTotal = channels
      .filter((c) => c.joined)
      .reduce((sum, c) => sum + c.unreadCount, 0);

    return Response.json({
      success: true,
      canCreate,
      unreadTotal,
      channels,
    });
  } catch (err) {
    return serverError("community-channels", err, "Failed to load channels");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    if (!(await canCreateCommunityChannel(tenant))) {
      return apiError(
        "Only Admin, HR, Team Leader, or Project Manager can create channels",
        403,
        "FORBIDDEN"
      );
    }

    const parsed = await parseBody(req, createChannelSchema);
    if (!parsed.ok) return parsed.error;

    const name = parsed.data.name.replace(/^#/, "").trim();
    let slug = slugifyChannelName(name);
    const clash = await db.communityChannel.findUnique({
      where: { companyId_slug: { companyId: tenant.companyId, slug } },
      select: { id: true },
    });
    if (clash) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const channel = await db.communityChannel.create({
      data: {
        companyId: tenant.companyId,
        name,
        slug,
        description: parsed.data.description || null,
        type: "CUSTOM",
        createdById: tenant.userId,
        members: {
          create: { userId: tenant.userId },
        },
      },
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
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({
      success: true,
      channel: {
        ...channel,
        createdAt: channel.createdAt.toISOString(),
        memberCount: channel._count.members,
        joined: true,
        lastActivityAt: channel.createdAt.toISOString(),
        unreadCount: 0,
      },
    });
  } catch (err) {
    return serverError("community-channels", err, "Failed to create channel");
  }
}
