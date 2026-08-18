import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";

/** Shared instant skeleton for dashboard module navigations. */
export default function ModuleLoading() {
  return <PageContentSkeleton rows={8} showStats />;
}
