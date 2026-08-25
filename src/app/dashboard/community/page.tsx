import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { CommunityContent } from "./CommunityContent";

export default function CommunityPage() {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <CommunityContent />
    </Suspense>
  );
}
