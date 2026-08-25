import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { ManpowerContent } from "./ManpowerContent";

export default function ManpowerPage() {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <ManpowerContent />
    </Suspense>
  );
}
