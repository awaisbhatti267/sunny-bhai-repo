import { cache } from "react";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { auth } from "./auth";
import { db } from "./db";
import { pageRolesForPath } from "./rbac";

export type TenantContext = {
  userId: string;
  companyId: string | null;
  role: string;
};

/**
 * Deduped per-request tenant context.
 * Prefer JWT claims (role / companyId) to avoid a remote DB round-trip on every
 * dashboard navigation — JWT is refreshed in Node every 10 minutes via auth.ts.
 */
export const getTenant = cache(async (): Promise<TenantContext | null> => {
  let session;
  try {
    session = await auth();
  } catch (err) {
    // Auth.js can throw JWTSessionError when jwt callback hits a DB timeout.
    // Treat as unauthenticated so pages redirect cleanly instead of crashing.
    console.warn(
      "[tenant] auth() failed:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
  if (!session?.user?.id) return null;

  if (session.user.role) {
    return {
      userId: session.user.id,
      companyId: session.user.companyId ?? null,
      role: session.user.role,
    };
  }

  // Fallback if JWT is missing role (legacy / partial session)
  try {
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
  } catch (err) {
    console.warn(
      "[tenant] user lookup failed:",
      err instanceof Error ? err.message : err
    );
    return {
      userId: session.user.id,
      companyId: session.user.companyId ?? null,
      role: session.user.role || "EMPLOYEE",
    };
  }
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
      primaryColor: true,
      secondaryColor: true,
      email: true,
      currency: true,
      workingHours: true,
      timezone: true,
      industry: true,
      city: true,
      letterheadHeaderUrl: true,
      letterheadFooterUrl: true,
      useCustomLetterhead: true,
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

/** Deduped: employee record linked to the current user (null if none). */
export const getMyEmployeeId = cache(async (): Promise<string | null> => {
  const tenant = await getTenant();
  if (!tenant?.userId || !tenant.companyId) return null;
  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
});

export function isEmployeeRole(role: string | null | undefined): boolean {
  return role === "EMPLOYEE" || role === "GENERAL_MANAGER";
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
