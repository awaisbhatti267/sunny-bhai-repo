import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { AttendanceContent } from "./AttendanceContent";

export default function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    from?: string;
    to?: string;
    page?: string;
    status?: string;
    employeeId?: string;
  }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
