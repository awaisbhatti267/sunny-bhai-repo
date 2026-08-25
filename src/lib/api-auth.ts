import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getTenant, type TenantContext } from "@/lib/tenant";
import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  HR_ROLES,
  PAYROLL_ROLES,
  RECRUIT_ROLES,
} from "@/lib/rbac";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "SERVER_ERROR";

export function apiError(
  error: string,
  status: number,
  code: ApiErrorCode = "SERVER_ERROR",
  details?: { fields?: Record<string, string>; [key: string]: unknown }
) {
  return NextResponse.json(
    details ? { error, code, details } : { error, code },
    { status }
  );
}

export async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) {
    return { session: null, error: apiError("Unauthorized", 401, "UNAUTHORIZED") };
  }
  return { session, error: null };
}

/** Requires authenticated user with a non-null companyId. */
export async function requireTenant(): Promise<
  | { tenant: TenantContext & { companyId: string }; error: null }
  | { tenant: null; error: NextResponse }
> {
  const tenant = await getTenant();
  if (!tenant?.userId) {
    return { tenant: null, error: apiError("Unauthorized", 401, "UNAUTHORIZED") };
  }
  if (!tenant.companyId) {
    return {
      tenant: null,
      error: apiError("No company associated with this account", 403, "FORBIDDEN"),
    };
  }
  return {
    tenant: { ...tenant, companyId: tenant.companyId },
    error: null,
  };
}

export async function requireRoles(
  tenant: TenantContext,
  roles: readonly string[]
): Promise<NextResponse | null> {
  if (!roles.includes(tenant.role)) {
    return apiError("Insufficient permissions", 403, "FORBIDDEN");
  }
  return null;
}

/**
 * Allow if target employee belongs to the current user, OR user has a privileged role.
 */
/**
 * ESS creates: use body employeeId when present; otherwise current user's employee.
 * HR/privileged callers should still pass employeeId explicitly when acting for others.
 */
export async function resolveEssEmployeeId(
  tenant: TenantContext & { companyId: string },
  bodyEmployeeId: string | null | undefined
): Promise<{ employeeId: string; error: null } | { employeeId: null; error: NextResponse }> {
  const trimmed = typeof bodyEmployeeId === "string" ? bodyEmployeeId.trim() : "";
  if (trimmed) {
    return { employeeId: trimmed, error: null };
  }
  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });
  if (!me) {
    return {
      employeeId: null,
      error: apiError(
        "No employee profile linked to this account",
        400,
        "VALIDATION"
      ),
    };
  }
  return { employeeId: me.id, error: null };
}

export async function requireSelfOrRoles(
  tenant: TenantContext & { companyId: string },
  targetEmployeeId: string,
  privilegedRoles: readonly string[]
): Promise<NextResponse | null> {
  if (privilegedRoles.includes(tenant.role)) return null;

  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });

  if (me?.id === targetEmployeeId) return null;

  return apiError(
    "You can only perform this action for your own employee record",
    403,
    "FORBIDDEN"
  );
}

export { APPROVER_ROLES, HR_ROLES, PAYROLL_ROLES, RECRUIT_ROLES };
