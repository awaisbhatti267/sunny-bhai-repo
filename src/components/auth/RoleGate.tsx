import { hasAnyRole } from "@/lib/rbac";

/** Server/client helper: render children only when role is allowed. */
export function RoleGate({
  role,
  allow,
  children,
}: {
  role?: string | null;
  allow: readonly string[];
  children: React.ReactNode;
}) {
  if (!hasAnyRole(role, allow)) return null;
  return <>{children}</>;
}
