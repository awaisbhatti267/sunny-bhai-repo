-- Safe status/role CHECKs (BUG-FINAL-009). Idempotent: drop if exists then add.
-- Does not change Prisma String types — app code unchanged.

ALTER TABLE "LeaveRequest" DROP CONSTRAINT IF EXISTS "LeaveRequest_status_check";
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_status_check"
  CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'));

ALTER TABLE "Attendance" DROP CONSTRAINT IF EXISTS "Attendance_status_check";
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_status_check"
  CHECK (status IN ('PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'WORK_FROM_HOME', 'HOLIDAY'));

ALTER TABLE "Employee" DROP CONSTRAINT IF EXISTS "Employee_status_check";
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_status_check"
  CHECK (status IN ('ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'));

ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_role_check";
ALTER TABLE "User" ADD CONSTRAINT "User_role_check"
  CHECK (role IN ('SUPER_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE', 'RECRUITER', 'FINANCE'));

ALTER TABLE "PerformanceReview" DROP CONSTRAINT IF EXISTS "PerformanceReview_status_check";
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_status_check"
  CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED'));
