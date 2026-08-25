import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { RegularizationContent } from "./RegularizationContent";

export default function RegularizationPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <RegularizationContent searchParams={searchParams} />
    </Suspense>
  );
}
