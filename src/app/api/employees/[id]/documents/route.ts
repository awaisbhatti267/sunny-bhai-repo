import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  HR_ROLES,
  apiError,
  requireRoles,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  DOCUMENTS_ALLOWED_MIMES,
  DOCUMENTS_UPLOAD_HINT,
  isAllowedDocumentFile,
} from "@/lib/upload-allowed";

const MAX_SIZE = 10 * 1024 * 1024;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  const selfErr = await requireSelfOrRoles(tenant, id, [
    ...HR_ROLES,
    ...APPROVER_ROLES,
    "FINANCE",
  ]);
  if (selfErr) return selfErr;

  const documents = await db.employeeDocument.findMany({
    where: { employeeId: id },
    orderBy: { uploadedAt: "desc" },
  });
  return Response.json(documents);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = (formData.get("type") as string) || "OTHER";
    const name = (formData.get("name") as string) || file?.name || "Document";
    const expiryDate = formData.get("expiryDate") as string | null;

    if (!file) return apiError("No file", 400, "VALIDATION");
    if (file.size > MAX_SIZE) {
      return apiError("File too large (max 10MB)", 400, "VALIDATION");
    }
    if (!isAllowedDocumentFile(file)) {
      return apiError(
        `Only ${DOCUMENTS_UPLOAD_HINT} allowed`,
        400,
        "VALIDATION"
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const path = `${tenant.companyId}/${id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const supabase = getSupabaseAdmin();
    const contentType =
      file.type ||
      (ext === "pdf"
        ? "application/pdf"
        : ext === "docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : ext === "doc"
            ? "application/msword"
            : "application/octet-stream");

    // Ensure documents bucket accepts PDF/Word (fixes older image-only bucket config)
    await supabase.storage.updateBucket("documents", {
      public: true,
      fileSizeLimit: MAX_SIZE,
      allowedMimeTypes: [...DOCUMENTS_ALLOWED_MIMES],
    });

    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(path, bytes, { contentType, upsert: false });

    if (uploadError) {
      return apiError(uploadError.message || "Upload failed", 500);
    }

    const { data: publicData } = supabase.storage
      .from("documents")
      .getPublicUrl(path);

    const document = await db.employeeDocument.create({
      data: {
        employeeId: id,
        type,
        name,
        fileUrl: publicData.publicUrl,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
      },
    });

    return Response.json({ success: true, document });
  } catch (err) {
    console.error(err);
    return apiError("Failed to upload document", 500);
  }
}

export async function DELETE(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get("documentId");
    if (!documentId) {
      return apiError("documentId required", 400, "VALIDATION");
    }

    const doc = await db.employeeDocument.findFirst({
      where: {
        id: documentId,
        employee: { user: { companyId: tenant.companyId } },
      },
    });
    if (!doc) return apiError("Document not found", 404, "NOT_FOUND");

    await db.employeeDocument.delete({ where: { id: documentId } });
    return Response.json({ success: true });
  } catch {
    return apiError("Failed", 500);
  }
}
