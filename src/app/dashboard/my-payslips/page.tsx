import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { MyPayslipsContent } from "./MyPayslipsContent";

export default function MyPayslipsPage() {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <MyPayslipsContent />
    </Suspense>
  );
}
