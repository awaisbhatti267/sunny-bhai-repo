import { getTenant, type TenantContext } from "@/lib/tenant";

export type ActionTenant = TenantContext & { companyId: string };

export type ActionResult<T = void> =
  | ({ ok: true } & (T extends void ? object : { data: T }))
  | { ok: false; error: string };

export async function requireActionTenant(): Promise<
  | { tenant: ActionTenant; error: null }
  | { tenant: null; error: string }
> {
  const tenant = await getTenant();
  if (!tenant?.userId) return { tenant: null, error: "Unauthorized" };
  if (!tenant.companyId) {
    return { tenant: null, error: "No company associated with this account" };
  }
  return {
    tenant: { ...tenant, companyId: tenant.companyId },
    error: null,
  };
}

export function requireActionRoles(
  tenant: ActionTenant,
  roles: readonly string[]
): string | null {
  if (!roles.includes(tenant.role)) return "Forbidden";
  return null;
}
