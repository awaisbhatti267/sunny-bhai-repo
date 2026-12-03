import { Suspense } from "react";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { AttendanceContent } from "./AttendanceContent";
import NewAttendancePage from "@/new-ui/attendance/page";

// Old UI preserved: AttendanceContent
export default function AttendancePage() {
  return <NewAttendancePage />;
}
