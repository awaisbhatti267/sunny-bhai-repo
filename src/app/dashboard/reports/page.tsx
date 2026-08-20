import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { ReportsContent } from "./ReportsContent";

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={10} showStats />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
