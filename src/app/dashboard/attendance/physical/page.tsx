import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { PhysicalAttendanceContent } from "./PhysicalAttendanceContent";

export default function PhysicalAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; from?: string; to?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <PhysicalAttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
