import { requirePageTenant } from "@/lib/tenant";
import {
  canCreateCommunityChannel,
  ensureCommunityChannelsForCompany,
  listCommunityChannels,
} from "@/lib/community";
import { type CommunityChannelDTO } from "./CommunityChat";
import { CommunityHub } from "./CommunityHub";

export async function CommunityContent() {
  const tenant = await requirePageTenant();

  // Lightweight ensure (cached 5 min) then list + permission in parallel
  await ensureCommunityChannelsForCompany(tenant.companyId, tenant.userId);

  const [channels, canCreate] = await Promise.all([
    listCommunityChannels(tenant.companyId, tenant.userId),
    canCreateCommunityChannel(tenant),
  ]);

  const initialChannels: CommunityChannelDTO[] = channels.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    type: c.type,
    departmentId: c.departmentId,
    createdById: c.createdById,
    createdAt: c.createdAt,
    memberCount: c.memberCount,
    joined: c.joined,
    lastActivityAt: c.lastActivityAt,
    unreadCount: c.unreadCount,
  }));

  return (
    <CommunityHub
      initialChannels={initialChannels}
      canCreate={canCreate}
      currentUserId={tenant.userId}
      canModerate={tenant.role === "SUPER_ADMIN"}
    />
  );
}
