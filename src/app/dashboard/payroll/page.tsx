import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { PayrollContent } from "./PayrollContent";

export default function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; page?: string; employeeId?: string; employeeSearch?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <PayrollContent searchParams={searchParams} />
    </Suspense>
  );
}
