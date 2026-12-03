import NewLeaveCalendarPage from "@/new-ui/leave/calendar/page";

// Old UI preserved in src/new-ui/leave/calendar/page.tsx
export default function LeaveCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  return <NewLeaveCalendarPage searchParams={searchParams} />;
}
