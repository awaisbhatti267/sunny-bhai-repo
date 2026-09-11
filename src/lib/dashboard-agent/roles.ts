import { HR_ROLES } from "@/lib/rbac";
import type { GraphKind } from "./types";

export function graphKindForRole(role: string): GraphKind {
  if (role === "SUPER_ADMIN") return "admin";
  if ((HR_ROLES as readonly string[]).includes(role)) return "hr";
  return "employee";
}

export function graphLabel(kind: GraphKind) {
  if (kind === "admin") return "Admin";
  if (kind === "hr") return "HR";
  return "Employee";
}
