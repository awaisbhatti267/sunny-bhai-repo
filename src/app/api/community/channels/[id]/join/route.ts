import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { serverError } from "@/lib/validate";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id } = await params;
    const channel = await db.communityChannel.findFirst({
      where: { id, companyId: tenant.companyId },
      select: { id: true },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");

    await db.communityChannelMember.upsert({
      where: {
        channelId_userId: { channelId: id, userId: tenant.userId },
      },
      create: { channelId: id, userId: tenant.userId },
      update: {},
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({ success: true });
  } catch (err) {
    return serverError("community-join", err, "Failed to join channel");
  }
}
