import { apiError } from "@/lib/api-auth";

/** Legacy unscoped community messages — use /api/community/channels/[id]/messages */
export async function GET() {
  return apiError(
    "Use /api/community/channels/[id]/messages",
    410,
    "VALIDATION"
  );
}

export async function POST() {
  return apiError(
    "Use /api/community/channels/[id]/messages",
    410,
    "VALIDATION"
  );
}
