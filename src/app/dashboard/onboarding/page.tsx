import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { OnboardingContent } from "./OnboardingContent";

export default function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <OnboardingContent searchParams={searchParams} />
    </Suspense>
  );
}
