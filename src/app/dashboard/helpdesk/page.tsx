import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { HelpdeskContent } from "./HelpdeskContent";

export default function HelpdeskPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    priority?: string;
    category?: string;
    page?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <HelpdeskContent searchParams={searchParams} />
    </Suspense>
  );
}
