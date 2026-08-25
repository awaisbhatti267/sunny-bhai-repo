import { apiError } from "@/lib/api-auth";

/** Legacy — use /api/community/channels/[id]/messages/[messageId] */
export async function PATCH() {
  return apiError(
    "Use /api/community/channels/[id]/messages/[messageId]",
    410,
    "VALIDATION"
  );
}

export async function DELETE() {
  return apiError(
    "Use /api/community/channels/[id]/messages/[messageId]",
    410,
    "VALIDATION"
  );
}
