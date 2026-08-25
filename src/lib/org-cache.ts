import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

/** Cached active departments for a company (filter dropdowns). */
export async function getCachedDepartments(companyId: string | null) {
  if (!companyId) return [];
  return unstable_cache(
    async () =>
      db.department.findMany({
        where: { companyId, isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
    ["org-departments-v1", companyId],
    { revalidate: 60, tags: [`org-depts:${companyId}`] }
  )();
}

/** Cached leave types for a company. */
export async function getCachedLeaveTypes(companyId: string | null) {
  if (!companyId) return [];
  return unstable_cache(
    async () =>
      db.leaveType.findMany({
        where: { companyId, isActive: true },
        orderBy: { name: "asc" },
      }),
    ["org-leave-types-v1", companyId],
    { revalidate: 60, tags: [`org-leave-types:${companyId}`] }
  )();
}
