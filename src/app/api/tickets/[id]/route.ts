import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { ticketCommentSchema, ticketPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, ticketPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { status, resolution, assignedToId } = parsed.data;

    const existing = await db.ticket.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Ticket not found", 404, "NOT_FOUND");

    const ticket = await db.ticket.update({
      where: { id },
      data: {
        status: status || undefined,
        resolution: resolution || undefined,
        assignedToId: assignedToId || undefined,
        resolvedAt: status === "RESOLVED" ? new Date() : undefined,
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("tickets", [`/dashboard/helpdesk/${id}`]);
    return Response.json({ success: true, ticket });
  } catch (err) {
    return serverError("tickets/[id]", err, "Failed");
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, ticketCommentSchema);
    if (!parsed.ok) return parsed.error;
    const { content } = parsed.data;

    const existing = await db.ticket.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Ticket not found", 404, "NOT_FOUND");

    const comment = await db.ticketComment.create({
      data: { ticketId: id, authorId: tenant.userId, content },
    });

    return Response.json({ success: true, comment });
  } catch (err) {
    return serverError("tickets/[id]/comment", err, "Failed");
  }
}
