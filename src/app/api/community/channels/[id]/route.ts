import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { HR_ROLES } from "@/lib/rbac";
import { serverError } from "@/lib/validate";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id } = await params;
    const channel = await db.communityChannel.findFirst({
      where: { id, companyId: tenant.companyId },
      select: { id: true, type: true, createdById: true },
    });
    if (!channel) return apiError("Channel not found", 404, "NOT_FOUND");

    if (channel.type === "GENERAL" || channel.type === "DEPARTMENT") {
      return apiError(
        "System channels (general / department) cannot be deleted",
        403,
        "FORBIDDEN"
      );
    }

    const isHr = HR_ROLES.includes(
      tenant.role as (typeof HR_ROLES)[number]
    );
    if (!isHr && channel.createdById !== tenant.userId) {
      return apiError(
        "Only the creator or Admin/HR can delete this channel",
        403,
        "FORBIDDEN"
      );
    }

    await db.communityChannel.delete({ where: { id } });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("community");

    return Response.json({ success: true });
  } catch (err) {
    return serverError("community-channel", err, "Failed to delete channel");
  }
}
