import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
import { pageRolesForPath } from "./rbac";

export type TenantContext = {
  userId: string;
  companyId: string | null;
  role: string;
};

/** Deduped per-request: layout + page share one User lookup. */
export const getTenant = cache(async (): Promise<TenantContext | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { companyId: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) return null;

  return {
    userId: session.user.id,
    companyId: user.companyId ?? session.user.companyId ?? null,
    role: user.role,
  };
});

/** Deduped per-request company lookup. */
export const getCompanyForTenant = cache(async (companyId: string | null) => {
  if (!companyId) return null;
  return db.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      name: true,
      logo: true,
      email: true,
      currency: true,
      workingHours: true,
      timezone: true,
      industry: true,
      city: true,
    },
  });
});

/** For Server Components: require logged-in user with companyId. */
export async function requirePageTenant(): Promise<TenantContext & { companyId: string }> {
  const tenant = await getTenant();
  if (!tenant?.userId) redirect("/login");
  if (!tenant.companyId) redirect("/login");
  return { ...tenant, companyId: tenant.companyId };
}

/** Redirect to dashboard if role cannot access this path. */
export async function requirePageRoles(pathname: string): Promise<TenantContext & { companyId: string }> {
  const tenant = await requirePageTenant();
  const roles = pageRolesForPath(pathname);
  if (roles && !roles.includes(tenant.role)) {
    redirect("/dashboard");
  }
  return tenant;
}

/** Filter employees belonging to a company (via linked User). Empty when no company — callers must requireTenant first. */
export function employeeTenantWhere(companyId: string | null): Prisma.EmployeeWhereInput {
  if (!companyId) return { id: "__none__" };
  return { user: { companyId } };
}

/** Filter org-level records that have a direct companyId column. */
export function companyTenantWhere(
  companyId: string | null
): { companyId: string } | { companyId: "__none__" } {
  if (!companyId) return { companyId: "__none__" };
  return { companyId };
}

/** Merge employee tenant filter into a parent where clause (e.g. leave, attendance). */
export function viaEmployee(
  companyId: string | null
): { employee: Prisma.EmployeeWhereInput } {
  return { employee: employeeTenantWhere(companyId) };
}

/** Fail-closed: missing companyId means not in tenant. */
export async function assertEmployeeInTenant(
  employeeId: string,
  companyId: string | null
): Promise<boolean> {
  if (!companyId) return false;
  const found = await db.employee.findFirst({
    where: { id: employeeId, user: { companyId } },
    select: { id: true },
  });
  return !!found;
}

export async function assertDeptInTenant(
  departmentId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.department.findFirst({
    where: { id: departmentId, companyId },
    select: { id: true },
  });
  return !!found;
}

export async function assertPositionInTenant(
  positionId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.position.findFirst({
    where: { id: positionId, companyId },
    select: { id: true },
  });
  return !!found;
}

export async function assertLeaveTypeInTenant(
  leaveTypeId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.leaveType.findFirst({
    where: { id: leaveTypeId, companyId },
    select: { id: true },
  });
  return !!found;
}

export async function assertJobInTenant(
  jobPostingId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.jobPosting.findFirst({
    where: {
      id: jobPostingId,
      OR: [{ companyId }, { department: { companyId } }],
    },
    select: { id: true },
  });
  return !!found;
}

export async function assertApplicationInTenant(
  applicationId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.application.findFirst({
    where: {
      id: applicationId,
      jobPosting: {
        OR: [{ companyId }, { department: { companyId } }],
      },
    },
    select: { id: true },
  });
  return !!found;
}

export async function assertCourseInTenant(
  courseId: string,
  companyId: string
): Promise<boolean> {
  const found = await db.trainingCourse.findFirst({
    where: { id: courseId, companyId },
    select: { id: true },
  });
  return !!found;
}
