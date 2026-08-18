import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { RecruitmentContent } from "./RecruitmentContent";

export default function RecruitmentPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <RecruitmentContent searchParams={searchParams} />
    </Suspense>
  );
}
