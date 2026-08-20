import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { SettingsContent } from "./SettingsContent";

export default function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ forcePassword?: string }>;
}) {
  return (
    <Suspense fallback={<PageContentSkeleton rows={8} showStats />}>
      <SettingsContent searchParams={searchParams} />
    </Suspense>
  );
}
