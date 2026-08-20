import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { EmployeesContent } from "./EmployeesContent";

export default function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    dept?: string;
    status?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <EmployeesContent searchParams={searchParams} />
    </Suspense>
  );
}
