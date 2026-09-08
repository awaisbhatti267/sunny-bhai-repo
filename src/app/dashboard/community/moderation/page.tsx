import { redirect } from "next/navigation";
import { requirePageTenant } from "@/lib/tenant";
import { MessageModerationClient } from "./MessageModerationClient";

export default async function MessageModerationPage() {
  const tenant = await requirePageTenant();
  if (tenant.role !== "SUPER_ADMIN") {
    redirect("/dashboard/community");
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <MessageModerationClient />
    </div>
  );
}
