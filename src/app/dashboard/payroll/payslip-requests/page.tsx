import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { PayslipRequestsContent } from "./PayslipRequestsContent";

export default function PayslipRequestsHrPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <PayslipRequestsContent searchParams={searchParams} />
    </Suspense>
  );
}
