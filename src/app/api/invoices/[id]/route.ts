import { db } from "@/lib/db";
import {
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { getSupabaseAdmin, STORAGE_BUCKETS } from "@/lib/supabase";
import { serverError } from "@/lib/validate";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  try {
    const { id } = await params;
    const doc = await db.companyInvoiceDoc.findFirst({
      where: { id, companyId: tenant.companyId },
      select: { id: true, storagePath: true },
    });
    if (!doc) return apiError("Document not found", 404, "NOT_FOUND");

    try {
      const supabase = getSupabaseAdmin();
      await supabase.storage
        .from(STORAGE_BUCKETS.documents)
        .remove([doc.storagePath]);
    } catch {
      /* DB delete still proceeds */
    }

    await db.companyInvoiceDoc.delete({ where: { id: doc.id } });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("invoices");

    return Response.json({ success: true });
  } catch (err) {
    return serverError("invoices/delete", err, "Failed to delete document");
  }
}
