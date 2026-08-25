import { requirePageTenant } from "@/lib/tenant";
import { HR_ROLES } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { EmployeeImportWizard } from "@/components/employees/EmployeeImportWizard";

export default async function EmployeeImportPage() {
  const tenant = await requirePageTenant();
  if (
    !HR_ROLES.includes(tenant.role as (typeof HR_ROLES)[number]) &&
    tenant.role !== "RECRUITER"
  ) {
    redirect("/dashboard/employees");
  }

  return <EmployeeImportWizard />;
}
