import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { LeaveContent } from "./LeaveContent";

export default function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <LeaveContent searchParams={searchParams} />
    </Suspense>
  );
}
