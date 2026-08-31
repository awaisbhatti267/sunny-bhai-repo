import { db } from "@/lib/db";
import {
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { getSupabaseAdmin, STORAGE_BUCKETS } from "@/lib/supabase";
import { parseLocalDateKey } from "@/lib/dates";
import { serverError } from "@/lib/validate";
import { isAllowedDocumentFile } from "@/lib/upload-allowed";

const MAX_SIZE = 10 * 1024 * 1024;
const DOC_TYPES = new Set(["INVOICE", "QUOTATION"]);

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const type = (searchParams.get("type") || "").trim().toUpperCase();
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: Record<string, unknown> = { companyId: tenant.companyId };
    if (type === "INVOICE" || type === "QUOTATION") where.type = type;

    if (q) {
      where.OR = [
        { clientName: { contains: q, mode: "insensitive" } },
        { title: { contains: q, mode: "insensitive" } },
        { docNumber: { contains: q, mode: "insensitive" } },
        { notes: { contains: q, mode: "insensitive" } },
      ];
    }

    if (from || to) {
      const range: { gte?: Date; lte?: Date } = {};
      if (from) range.gte = parseLocalDateKey(from);
      if (to) {
        const end = parseLocalDateKey(to);
        end.setHours(23, 59, 59, 999);
        range.lte = end;
      }
      where.docDate = range;
    }

    const docs = await db.companyInvoiceDoc.findMany({
      where,
      orderBy: [{ docDate: "desc" }, { createdAt: "desc" }],
      take: 200,
      select: {
        id: true,
        type: true,
        title: true,
        clientName: true,
        docNumber: true,
        docDate: true,
        amount: true,
        currency: true,
        notes: true,
        fileName: true,
        fileUrl: true,
        mimeType: true,
        createdAt: true,
        uploadedBy: { select: { name: true, email: true } },
      },
    });

    return Response.json({ success: true, docs });
  } catch (err) {
    return serverError("invoices", err, "Failed to load documents");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, ["SUPER_ADMIN"]);
  if (roleErr) return roleErr;

  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const typeRaw = String(form.get("type") || "").toUpperCase();
    const title = String(form.get("title") || "").trim();
    const clientName = String(form.get("clientName") || "").trim();
    const docNumber = String(form.get("docNumber") || "").trim() || null;
    const docDateRaw = String(form.get("docDate") || "").trim();
    const amountRaw = String(form.get("amount") || "").trim();
    const currency = String(form.get("currency") || "").trim() || null;
    const notes = String(form.get("notes") || "").trim() || null;

    if (!file) return apiError("PDF/file required", 400, "VALIDATION");
    if (file.size > MAX_SIZE) {
      return apiError("File too large (max 10MB)", 400, "VALIDATION");
    }
    if (!DOC_TYPES.has(typeRaw)) {
      return apiError("Type must be INVOICE or QUOTATION", 400, "VALIDATION");
    }
    if (!clientName) {
      return apiError("Client name is required", 400, "VALIDATION");
    }
    if (!isAllowedDocumentFile(file)) {
      return apiError("Only PDF or Word documents allowed", 400, "VALIDATION");
    }

    const docTitle =
      title ||
      `${typeRaw === "INVOICE" ? "Invoice" : "Quotation"} — ${clientName}`;

    let docDate: Date | null = null;
    if (docDateRaw) {
      docDate = parseLocalDateKey(docDateRaw);
      if (Number.isNaN(docDate.getTime())) {
        return apiError("Invalid document date", 400, "VALIDATION");
      }
    }

    let amount: number | null = null;
    if (amountRaw) {
      const n = Number(amountRaw.replace(/,/g, ""));
      if (!Number.isFinite(n)) {
        return apiError("Invalid amount", 400, "VALIDATION");
      }
      amount = n;
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "pdf";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const storagePath = `${tenant.companyId}/invoices/${fileName}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "application/pdf";

    const supabase = getSupabaseAdmin();
    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKETS.documents)
      .upload(storagePath, bytes, { contentType: mimeType, upsert: false });

    if (uploadError) {
      return apiError(uploadError.message || "Upload failed", 500);
    }

    const { data: pub } = supabase.storage
      .from(STORAGE_BUCKETS.documents)
      .getPublicUrl(storagePath);

    const doc = await db.companyInvoiceDoc.create({
      data: {
        companyId: tenant.companyId,
        type: typeRaw,
        title: docTitle,
        clientName,
        docNumber,
        docDate,
        amount,
        currency,
        notes,
        fileName: file.name,
        fileUrl: pub.publicUrl,
        storagePath,
        mimeType,
        uploadedById: tenant.userId,
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("invoices");

    return Response.json({ success: true, doc });
  } catch (err) {
    return serverError("invoices", err, "Failed to save document");
  }
}
