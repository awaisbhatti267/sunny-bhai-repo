import { revalidateTag } from "next/cache";

/**
 * Invalidate notification cache after community/DM state changes.
 * Ensures notification badge updates immediately when user reads messages.
 */
export function revalidateNotificationCache(companyId: string, userId?: string) {
  // Company-wide revalidation
  revalidateTag(`pending-${companyId}`);
  
  // User-specific revalidation (if userId provided)
  if (userId) {
    revalidateTag(`pending-${companyId}-${userId}`);
  }
}
