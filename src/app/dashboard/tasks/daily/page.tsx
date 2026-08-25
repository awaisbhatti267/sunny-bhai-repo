import { redirect } from "next/navigation";
import { requirePageTenant } from "@/lib/tenant";
import {
  canAccessDailyCards,
  formatWorkDate,
  workDateInKarachi,
} from "@/lib/task-submit";
import { DailyTeamCards } from "./DailyTeamCards";

export default async function DailyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const tenant = await requirePageTenant();
  if (!(await canAccessDailyCards(tenant))) {
    redirect("/dashboard/tasks");
  }

  const params = await searchParams;
  const initialDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : formatWorkDate(workDateInKarachi());

  return <DailyTeamCards initialDate={initialDate} />;
}
