import { requireTenant, apiError } from "@/lib/api-auth";
import { getMyProfile } from "@/lib/me-profile";
import { serverError } from "@/lib/validate";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const profile = await getMyProfile(tenant.userId);
    if (!profile) return apiError("User not found", 404, "NOT_FOUND");
    return Response.json({ success: true, profile });
  } catch (err) {
    return serverError("me-profile", err, "Failed to load profile");
  }
}
