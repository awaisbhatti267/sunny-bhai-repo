import { apiError } from "@/lib/api-auth";

/** Public organization registration is permanently disabled. */
export async function POST() {
  return apiError(
    "Organization registration is disabled. Contact your administrator.",
    403,
    "FORBIDDEN"
  );
}
