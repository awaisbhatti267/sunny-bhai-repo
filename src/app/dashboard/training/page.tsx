import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { TrainingContent } from "./TrainingContent";

export default function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <TrainingContent searchParams={searchParams} />
    </Suspense>
  );
}
