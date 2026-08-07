import { auth } from "@/lib/auth";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  getSupabaseAdmin,
  STORAGE_BUCKETS,
  type UploadType,
} from "@/lib/supabase";
import { serverError } from "@/lib/validate";
import { uploadTypeSchema } from "@/lib/validators";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
  "application/pdf",
];
const MAX_SIZE = 5 * 1024 * 1024;

function resolveBucket(type: string | null): string {
  if (type && type in STORAGE_BUCKETS) {
    return STORAGE_BUCKETS[type as UploadType];
  }
  return STORAGE_BUCKETS.cnic;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return apiError("Unauthorized", 401, "UNAUTHORIZED");

  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = formData.get("type") as string | null;

    if (!file) return apiError("No file", 400, "VALIDATION");
    if (file.size > MAX_SIZE) {
      return apiError("File too large (max 5MB)", 400, "VALIDATION");
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return apiError("Only JPG/PNG/WEBP/PDF allowed", 400, "VALIDATION");
    }

    if (type) {
      const typeCheck = uploadTypeSchema.safeParse(type);
      if (!typeCheck.success) {
        return apiError(
          "Invalid upload type (avatar|cnic|documents|receipts)",
          400,
          "VALIDATION"
        );
      }
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const bucket = resolveBucket(type);
    const path = `${tenant.companyId}/${tenant.userId}/${fileName}`;

    const supabase = getSupabaseAdmin();
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return apiError(uploadError.message || "Upload failed", 500);
    }

    const { data: publicData } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);

    return Response.json({
      success: true,
      url: publicData.publicUrl,
      bucket,
      path,
    });
  } catch (err) {
    return serverError("upload", err, "Upload failed");
  }
}
