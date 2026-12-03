import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { LeaveContent } from "./LeaveContent";
import NewLeavePage from "@/new-ui/leave/page";

// Old UI preserved: LeaveContent
export default function LeavePage() {
  return <NewLeavePage />;
}
