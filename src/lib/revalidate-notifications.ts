/**
 * Notification cache revalidation marker.
 * Note: Actual cache invalidation happens via reduced TTL (5 seconds)
 * in /api/notifications/pending route.ts
 * 
 * This function is kept for future use when Next.js revalidateTag API
 * is properly integrated.
 */
export function revalidateNotificationCache(companyId: string, userId?: string) {
  // TTL-based cache invalidation (see pending/route.ts)
  // Cache will expire within 5 seconds after messages are read
  void companyId; // Use params to satisfy linter
  void userId;
}
