import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { PerformanceContent } from "./PerformanceContent";

export default function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <PerformanceContent searchParams={searchParams} />
    </Suspense>
  );
}
