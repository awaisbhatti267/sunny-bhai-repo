import { requirePageTenant } from "@/lib/tenant";
import {
  canCreateCommunityChannel,
  ensureCommunityChannelsForCompany,
  listCommunityChannels,
} from "@/lib/community";
import { type CommunityChannelDTO } from "./CommunityChat";
import { CommunityHub } from "./CommunityHub";

export default async function CommunityPage() {
  const tenant = await requirePageTenant();
  await ensureCommunityChannelsForCompany(tenant.companyId, tenant.userId);

  const channels = await listCommunityChannels(
    tenant.companyId,
    tenant.userId
  );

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

  const canCreate = await canCreateCommunityChannel(tenant);

  return (
    <CommunityHub
      initialChannels={initialChannels}
      canCreate={canCreate}
      currentUserId={tenant.userId}
      canModerate={tenant.role === "SUPER_ADMIN"}
    />
  );
}
