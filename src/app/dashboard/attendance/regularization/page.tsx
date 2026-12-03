import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { RegularizationContent } from "./RegularizationContent";
import NewRegularizationPage from "@/new-ui/attendance/regularization/page";

// Old UI preserved: RegularizationContent
export default function RegularizationPage() {
  return <NewRegularizationPage />;
}
