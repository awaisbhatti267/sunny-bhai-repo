import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { AlertsContent } from "./AlertsContent";

export default function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; type?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <AlertsContent searchParams={searchParams} />
    </Suspense>
  );
}
