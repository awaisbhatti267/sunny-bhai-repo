import { auth } from "@/lib/auth";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  getSupabaseAdmin,
  STORAGE_BUCKETS,
  type UploadType,
} from "@/lib/supabase";
import { serverError } from "@/lib/validate";
import { uploadTypeSchema } from "@/lib/validators";
import {
  DOCUMENTS_ALLOWED_MIMES,
  DOCUMENTS_UPLOAD_HINT,
  isAllowedAvatarFile,
  isAllowedDocumentFile,
} from "@/lib/upload-allowed";

const MAX_SIZE = 10 * 1024 * 1024;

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
      return apiError("File too large (max 10MB)", 400, "VALIDATION");
    }

    const bucket = resolveBucket(type);
    const avatarOrCnic = bucket === "avatars" || bucket === "cnic";
    const ok = avatarOrCnic
      ? isAllowedAvatarFile(file)
      : isAllowedDocumentFile(file);
    if (!ok) {
      return apiError(
        avatarOrCnic
          ? "Only raster images allowed (JPEG, PNG, WebP, GIF). SVG is not permitted."
          : `Only ${DOCUMENTS_UPLOAD_HINT} allowed`,
        400,
        "VALIDATION"
      );
    }

    if (type) {
      const typeCheck = uploadTypeSchema.safeParse(type);
      if (!typeCheck.success) {
          return apiError(
            "Invalid upload type (avatar|cnic|documents|receipts|letterhead|payslip-template)",
          400,
          "VALIDATION"
        );
      }
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const path = `${tenant.companyId}/${tenant.userId}/${fileName}`;

    const supabase = getSupabaseAdmin();
    const bytes = Buffer.from(await file.arrayBuffer());
    const contentType = file.type || "application/octet-stream";

    if (bucket === "documents") {
      await supabase.storage.updateBucket("documents", {
        public: true,
        fileSizeLimit: MAX_SIZE,
        allowedMimeTypes: [...DOCUMENTS_ALLOWED_MIMES],
      });
    }

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, bytes, {
        contentType,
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
