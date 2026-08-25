import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { ProfileRequestsContent } from "./ProfileRequestsContent";

export default function ProfileRequestsPage() {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} />}>
      <ProfileRequestsContent />
    </Suspense>
  );
}
