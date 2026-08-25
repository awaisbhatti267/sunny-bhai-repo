import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { ExpenseContent } from "./ExpenseContent";

export default function ExpensePage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    status?: string;
    page?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <ExpenseContent searchParams={searchParams} />
    </Suspense>
  );
}
