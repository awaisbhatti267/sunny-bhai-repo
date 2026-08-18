# DATABASE TEST REPORT — WorkNest HCM

**Date:** 2026-08-13T09:38:04.866Z  
**Phase:** 1 — Database Testing  
**Application code modified:** No  
**Destructive tests against production:** No  

## Environment

| Item | Value |
|------|-------|
| ORM | Prisma 5.x |
| Database | PostgreSQL (Supabase) |
| Schema source | `prisma/schema.prisma` |
| Migrations | **None** (`db push` workflow) |
| Read target | REMOTE_SUPABASE_LIKE (read-only tests only) |
| TEST_DATABASE_URL | NOT SET / unsafe — destructive suite BLOCKED |
| Local Docker/Supabase | Unavailable during this run |

## Summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | 229 |
| PASSED | 216 |
| FAILED | 7 |
| BLOCKED | 6 |
| SKIPPED | 0 |

### Severity of failures

| Severity | Count |
|----------|------:|
| CRITICAL | 0 |
| HIGH | 2 |
| MEDIUM | 4 |
| LOW | 1 |

## Test inventory by area

### Tables

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-TBL-S-Company | Schema declares model Company | **PASS** | - |
| DB-TBL-S-User | Schema declares model User | **PASS** | - |
| DB-TBL-S-Department | Schema declares model Department | **PASS** | - |
| DB-TBL-S-Position | Schema declares model Position | **PASS** | - |
| DB-TBL-S-Employee | Schema declares model Employee | **PASS** | - |
| DB-TBL-S-EmergencyContact | Schema declares model EmergencyContact | **PASS** | - |
| DB-TBL-S-EmployeeDocument | Schema declares model EmployeeDocument | **PASS** | - |
| DB-TBL-S-LeaveType | Schema declares model LeaveType | **PASS** | - |
| DB-TBL-S-LeaveRequest | Schema declares model LeaveRequest | **PASS** | - |
| DB-TBL-S-Attendance | Schema declares model Attendance | **PASS** | - |
| DB-TBL-S-AttendanceRegularizationRequest | Schema declares model AttendanceRegularizationRequest | **PASS** | - |
| DB-TBL-S-PhysicalAttendance | Schema declares model PhysicalAttendance | **PASS** | - |
| DB-TBL-S-BiometricDevice | Schema declares model BiometricDevice | **PASS** | - |
| DB-TBL-S-BiometricPunch | Schema declares model BiometricPunch | **PASS** | - |
| DB-TBL-S-AttendancePresenceSegment | Schema declares model AttendancePresenceSegment | **PASS** | - |
| DB-TBL-S-PayrollRecord | Schema declares model PayrollRecord | **PASS** | - |
| DB-TBL-S-PayslipRequest | Schema declares model PayslipRequest | **PASS** | - |
| DB-TBL-S-ProfileChangeRequest | Schema declares model ProfileChangeRequest | **PASS** | - |
| DB-TBL-S-JobPosting | Schema declares model JobPosting | **PASS** | - |
| DB-TBL-S-OnboardingChecklist | Schema declares model OnboardingChecklist | **PASS** | - |
| DB-TBL-S-Application | Schema declares model Application | **PASS** | - |
| DB-TBL-S-Interview | Schema declares model Interview | **PASS** | - |
| DB-TBL-S-PerformanceReview | Schema declares model PerformanceReview | **PASS** | - |
| DB-TBL-S-TrainingCourse | Schema declares model TrainingCourse | **PASS** | - |
| DB-TBL-S-EmployeeTraining | Schema declares model EmployeeTraining | **PASS** | - |
| DB-TBL-S-ExpenseClaim | Schema declares model ExpenseClaim | **PASS** | - |
| DB-TBL-S-Ticket | Schema declares model Ticket | **PASS** | - |
| DB-TBL-S-TicketComment | Schema declares model TicketComment | **PASS** | - |
| DB-TBL-S-TravelRequest | Schema declares model TravelRequest | **PASS** | - |
| DB-TBL-S-HRLetter | Schema declares model HRLetter | **PASS** | - |
| DB-TBL-S-ExitRecord | Schema declares model ExitRecord | **PASS** | - |
| DB-TBL-S-Holiday | Schema declares model Holiday | **PASS** | - |
| DB-TBL-S-ManpowerPlan | Schema declares model ManpowerPlan | **PASS** | - |
| DB-TBL-S-NotificationPref | Schema declares model NotificationPref | **PASS** | - |
| DB-TBL-S-Alert | Schema declares model Alert | **PASS** | - |
| DB-TBL-S-Task | Schema declares model Task | **PASS** | - |
| DB-TBL-S-TaskComment | Schema declares model TaskComment | **PASS** | - |
| DB-TBL-S-TaskSubmission | Schema declares model TaskSubmission | **PASS** | - |
| DB-TBL-S-LetterTemplate | Schema declares model LetterTemplate | **PASS** | - |
| DB-TBL-S-CommunityChannel | Schema declares model CommunityChannel | **PASS** | - |
| DB-TBL-S-CommunityChannelMember | Schema declares model CommunityChannelMember | **PASS** | - |
| DB-TBL-S-CommunityMessage | Schema declares model CommunityMessage | **PASS** | - |
| DB-TBL-S-DirectConversation | Schema declares model DirectConversation | **PASS** | - |
| DB-TBL-S-DirectConversationMember | Schema declares model DirectConversationMember | **PASS** | - |
| DB-TBL-S-DirectMessage | Schema declares model DirectMessage | **PASS** | - |
| DB-TBL-L-Company | Live DB has table "Company" | **PASS** | - |
| DB-TBL-L-User | Live DB has table "User" | **PASS** | - |
| DB-TBL-L-Department | Live DB has table "Department" | **PASS** | - |
| DB-TBL-L-Position | Live DB has table "Position" | **PASS** | - |
| DB-TBL-L-Employee | Live DB has table "Employee" | **PASS** | - |
| DB-TBL-L-EmergencyContact | Live DB has table "EmergencyContact" | **PASS** | - |
| DB-TBL-L-EmployeeDocument | Live DB has table "EmployeeDocument" | **PASS** | - |
| DB-TBL-L-LeaveType | Live DB has table "LeaveType" | **PASS** | - |
| DB-TBL-L-LeaveRequest | Live DB has table "LeaveRequest" | **PASS** | - |
| DB-TBL-L-Attendance | Live DB has table "Attendance" | **PASS** | - |
| DB-TBL-L-AttendanceRegularizationRequest | Live DB has table "AttendanceRegularizationRequest" | **PASS** | - |
| DB-TBL-L-PhysicalAttendance | Live DB has table "PhysicalAttendance" | **PASS** | - |
| DB-TBL-L-BiometricDevice | Live DB has table "BiometricDevice" | **PASS** | - |
| DB-TBL-L-BiometricPunch | Live DB has table "BiometricPunch" | **PASS** | - |
| DB-TBL-L-AttendancePresenceSegment | Live DB has table "AttendancePresenceSegment" | **PASS** | - |
| DB-TBL-L-PayrollRecord | Live DB has table "PayrollRecord" | **PASS** | - |
| DB-TBL-L-PayslipRequest | Live DB has table "PayslipRequest" | **PASS** | - |
| DB-TBL-L-ProfileChangeRequest | Live DB has table "ProfileChangeRequest" | **PASS** | - |
| DB-TBL-L-JobPosting | Live DB has table "JobPosting" | **PASS** | - |
| DB-TBL-L-OnboardingChecklist | Live DB has table "OnboardingChecklist" | **PASS** | - |
| DB-TBL-L-Application | Live DB has table "Application" | **PASS** | - |
| DB-TBL-L-Interview | Live DB has table "Interview" | **PASS** | - |
| DB-TBL-L-PerformanceReview | Live DB has table "PerformanceReview" | **PASS** | - |
| DB-TBL-L-TrainingCourse | Live DB has table "TrainingCourse" | **PASS** | - |
| DB-TBL-L-EmployeeTraining | Live DB has table "EmployeeTraining" | **PASS** | - |
| DB-TBL-L-ExpenseClaim | Live DB has table "ExpenseClaim" | **PASS** | - |
| DB-TBL-L-Ticket | Live DB has table "Ticket" | **PASS** | - |
| DB-TBL-L-TicketComment | Live DB has table "TicketComment" | **PASS** | - |
| DB-TBL-L-TravelRequest | Live DB has table "TravelRequest" | **PASS** | - |
| DB-TBL-L-HRLetter | Live DB has table "HRLetter" | **PASS** | - |
| DB-TBL-L-ExitRecord | Live DB has table "ExitRecord" | **PASS** | - |
| DB-TBL-L-Holiday | Live DB has table "Holiday" | **PASS** | - |
| DB-TBL-L-ManpowerPlan | Live DB has table "ManpowerPlan" | **PASS** | - |
| DB-TBL-L-NotificationPref | Live DB has table "NotificationPref" | **PASS** | - |
| DB-TBL-L-Alert | Live DB has table "Alert" | **PASS** | - |
| DB-TBL-L-Task | Live DB has table "Task" | **PASS** | - |
| DB-TBL-L-TaskComment | Live DB has table "TaskComment" | **PASS** | - |
| DB-TBL-L-TaskSubmission | Live DB has table "TaskSubmission" | **PASS** | - |
| DB-TBL-L-LetterTemplate | Live DB has table "LetterTemplate" | **PASS** | - |
| DB-TBL-L-CommunityChannel | Live DB has table "CommunityChannel" | **PASS** | - |
| DB-TBL-L-CommunityChannelMember | Live DB has table "CommunityChannelMember" | **PASS** | - |
| DB-TBL-L-CommunityMessage | Live DB has table "CommunityMessage" | **PASS** | - |
| DB-TBL-L-DirectConversation | Live DB has table "DirectConversation" | **PASS** | - |
| DB-TBL-L-DirectConversationMember | Live DB has table "DirectConversationMember" | **PASS** | - |
| DB-TBL-L-DirectMessage | Live DB has table "DirectMessage" | **PASS** | - |
| DB-TBL-EXTRA | No unexpected public tables (informational) | **PASS** | INFO |

### Primary Keys

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-PK-S-Company | Company has String @id primary key | **PASS** | - |
| DB-PK-S-User | User has String @id primary key | **PASS** | - |
| DB-PK-S-Department | Department has String @id primary key | **PASS** | - |
| DB-PK-S-Position | Position has String @id primary key | **PASS** | - |
| DB-PK-S-Employee | Employee has String @id primary key | **PASS** | - |
| DB-PK-S-EmergencyContact | EmergencyContact has String @id primary key | **PASS** | - |
| DB-PK-S-EmployeeDocument | EmployeeDocument has String @id primary key | **PASS** | - |
| DB-PK-S-LeaveType | LeaveType has String @id primary key | **PASS** | - |
| DB-PK-S-LeaveRequest | LeaveRequest has String @id primary key | **PASS** | - |
| DB-PK-S-Attendance | Attendance has String @id primary key | **PASS** | - |
| DB-PK-S-AttendanceRegularizationRequest | AttendanceRegularizationRequest has String @id primary key | **PASS** | - |
| DB-PK-S-PhysicalAttendance | PhysicalAttendance has String @id primary key | **PASS** | - |
| DB-PK-S-BiometricDevice | BiometricDevice has String @id primary key | **PASS** | - |
| DB-PK-S-BiometricPunch | BiometricPunch has String @id primary key | **PASS** | - |
| DB-PK-S-AttendancePresenceSegment | AttendancePresenceSegment has String @id primary key | **PASS** | - |
| DB-PK-S-PayrollRecord | PayrollRecord has String @id primary key | **PASS** | - |
| DB-PK-S-PayslipRequest | PayslipRequest has String @id primary key | **PASS** | - |
| DB-PK-S-ProfileChangeRequest | ProfileChangeRequest has String @id primary key | **PASS** | - |
| DB-PK-S-JobPosting | JobPosting has String @id primary key | **PASS** | - |
| DB-PK-S-OnboardingChecklist | OnboardingChecklist has String @id primary key | **PASS** | - |
| DB-PK-S-Application | Application has String @id primary key | **PASS** | - |
| DB-PK-S-Interview | Interview has String @id primary key | **PASS** | - |
| DB-PK-S-PerformanceReview | PerformanceReview has String @id primary key | **PASS** | - |
| DB-PK-S-TrainingCourse | TrainingCourse has String @id primary key | **PASS** | - |
| DB-PK-S-EmployeeTraining | EmployeeTraining has String @id primary key | **PASS** | - |
| DB-PK-S-ExpenseClaim | ExpenseClaim has String @id primary key | **PASS** | - |
| DB-PK-S-Ticket | Ticket has String @id primary key | **PASS** | - |
| DB-PK-S-TicketComment | TicketComment has String @id primary key | **PASS** | - |
| DB-PK-S-TravelRequest | TravelRequest has String @id primary key | **PASS** | - |
| DB-PK-S-HRLetter | HRLetter has String @id primary key | **PASS** | - |
| DB-PK-S-ExitRecord | ExitRecord has String @id primary key | **PASS** | - |
| DB-PK-S-Holiday | Holiday has String @id primary key | **PASS** | - |
| DB-PK-S-ManpowerPlan | ManpowerPlan has String @id primary key | **PASS** | - |
| DB-PK-S-NotificationPref | NotificationPref has String @id primary key | **PASS** | - |
| DB-PK-S-Alert | Alert has String @id primary key | **PASS** | - |
| DB-PK-S-Task | Task has String @id primary key | **PASS** | - |
| DB-PK-S-TaskComment | TaskComment has String @id primary key | **PASS** | - |
| DB-PK-S-TaskSubmission | TaskSubmission has String @id primary key | **PASS** | - |
| DB-PK-S-LetterTemplate | LetterTemplate has String @id primary key | **PASS** | - |
| DB-PK-S-CommunityChannel | CommunityChannel has String @id primary key | **PASS** | - |
| DB-PK-S-CommunityChannelMember | CommunityChannelMember has String @id primary key | **PASS** | - |
| DB-PK-S-CommunityMessage | CommunityMessage has String @id primary key | **PASS** | - |
| DB-PK-S-DirectConversation | DirectConversation has String @id primary key | **PASS** | - |
| DB-PK-S-DirectConversationMember | DirectConversationMember has String @id primary key | **PASS** | - |
| DB-PK-S-DirectMessage | DirectMessage has String @id primary key | **PASS** | - |
| DB-PK-L-Company | Live table Company has PRIMARY KEY | **PASS** | - |
| DB-PK-L-User | Live table User has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Department | Live table Department has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Position | Live table Position has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Employee | Live table Employee has PRIMARY KEY | **PASS** | - |
| DB-PK-L-EmergencyContact | Live table EmergencyContact has PRIMARY KEY | **PASS** | - |
| DB-PK-L-EmployeeDocument | Live table EmployeeDocument has PRIMARY KEY | **PASS** | - |
| DB-PK-L-LeaveType | Live table LeaveType has PRIMARY KEY | **PASS** | - |
| DB-PK-L-LeaveRequest | Live table LeaveRequest has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Attendance | Live table Attendance has PRIMARY KEY | **PASS** | - |
| DB-PK-L-AttendanceRegularizationRequest | Live table AttendanceRegularizationRequest has PRIMARY KEY | **PASS** | - |
| DB-PK-L-PhysicalAttendance | Live table PhysicalAttendance has PRIMARY KEY | **PASS** | - |
| DB-PK-L-BiometricDevice | Live table BiometricDevice has PRIMARY KEY | **PASS** | - |
| DB-PK-L-BiometricPunch | Live table BiometricPunch has PRIMARY KEY | **PASS** | - |
| DB-PK-L-AttendancePresenceSegment | Live table AttendancePresenceSegment has PRIMARY KEY | **PASS** | - |
| DB-PK-L-PayrollRecord | Live table PayrollRecord has PRIMARY KEY | **PASS** | - |
| DB-PK-L-PayslipRequest | Live table PayslipRequest has PRIMARY KEY | **PASS** | - |
| DB-PK-L-ProfileChangeRequest | Live table ProfileChangeRequest has PRIMARY KEY | **PASS** | - |
| DB-PK-L-JobPosting | Live table JobPosting has PRIMARY KEY | **PASS** | - |
| DB-PK-L-OnboardingChecklist | Live table OnboardingChecklist has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Application | Live table Application has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Interview | Live table Interview has PRIMARY KEY | **PASS** | - |
| DB-PK-L-PerformanceReview | Live table PerformanceReview has PRIMARY KEY | **PASS** | - |
| DB-PK-L-TrainingCourse | Live table TrainingCourse has PRIMARY KEY | **PASS** | - |
| DB-PK-L-EmployeeTraining | Live table EmployeeTraining has PRIMARY KEY | **PASS** | - |
| DB-PK-L-ExpenseClaim | Live table ExpenseClaim has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Ticket | Live table Ticket has PRIMARY KEY | **PASS** | - |
| DB-PK-L-TicketComment | Live table TicketComment has PRIMARY KEY | **PASS** | - |
| DB-PK-L-TravelRequest | Live table TravelRequest has PRIMARY KEY | **PASS** | - |
| DB-PK-L-HRLetter | Live table HRLetter has PRIMARY KEY | **PASS** | - |
| DB-PK-L-ExitRecord | Live table ExitRecord has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Holiday | Live table Holiday has PRIMARY KEY | **PASS** | - |
| DB-PK-L-ManpowerPlan | Live table ManpowerPlan has PRIMARY KEY | **PASS** | - |
| DB-PK-L-NotificationPref | Live table NotificationPref has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Alert | Live table Alert has PRIMARY KEY | **PASS** | - |
| DB-PK-L-Task | Live table Task has PRIMARY KEY | **PASS** | - |
| DB-PK-L-TaskComment | Live table TaskComment has PRIMARY KEY | **PASS** | - |
| DB-PK-L-TaskSubmission | Live table TaskSubmission has PRIMARY KEY | **PASS** | - |
| DB-PK-L-LetterTemplate | Live table LetterTemplate has PRIMARY KEY | **PASS** | - |
| DB-PK-L-CommunityChannel | Live table CommunityChannel has PRIMARY KEY | **PASS** | - |
| DB-PK-L-CommunityChannelMember | Live table CommunityChannelMember has PRIMARY KEY | **PASS** | - |
| DB-PK-L-CommunityMessage | Live table CommunityMessage has PRIMARY KEY | **PASS** | - |
| DB-PK-L-DirectConversation | Live table DirectConversation has PRIMARY KEY | **PASS** | - |
| DB-PK-L-DirectConversationMember | Live table DirectConversationMember has PRIMARY KEY | **PASS** | - |
| DB-PK-L-DirectMessage | Live table DirectMessage has PRIMARY KEY | **PASS** | - |

### Foreign Keys

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-FK-S-LEAVE-CASCADE | LeaveRequest declares onDelete behavior for employee | **FAIL** | MEDIUM |
| DB-FK-S-ATTENDANCE-CASCADE | Attendance declares onDelete behavior for employee | **FAIL** | MEDIUM |
| DB-FK-S-MANAGER | Employee.managerId has FK relation to Employee | **PASS** | MEDIUM |
| DB-FK-S-REVIEWER | PerformanceReview.reviewerId has FK to Employee/User | **FAIL** | MEDIUM |
| DB-FK-L-COUNT | Foreign keys exist in live database | **PASS** | - |

### Unique Constraints

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-UQ-S-USER-EMAIL | User.email is @unique | **PASS** | - |
| DB-UQ-S-EMP-CODE | Employee.empCode is @unique | **PASS** | - |
| DB-UQ-S-EMP-EMAIL | Employee.email is @unique | **PASS** | - |
| DB-UQ-S-ATTENDANCE | Attendance unique (employeeId, date) | **PASS** | - |
| DB-UQ-S-PHYSICAL | PhysicalAttendance unique (employeeId, date) | **PASS** | - |
| DB-UQ-S-DEVICE | BiometricDevice unique (companyId, serialNumber) | **PASS** | - |
| DB-UQ-S-PAYROLL | PayrollRecord unique (employeeId, month, year) | **PASS** | - |
| DB-UQ-S-COMPANY-SLUG | Company.slug is @unique | **PASS** | - |
| DB-UQ-L-User | Live table User has UNIQUE constraint or unique index | **PASS** | - |
| DB-UQ-L-Employee | Live table Employee has UNIQUE constraint or unique index | **PASS** | - |
| DB-UQ-L-Attendance | Live table Attendance has UNIQUE constraint or unique index | **PASS** | - |
| DB-UQ-L-Company | Live table Company has UNIQUE constraint or unique index | **PASS** | - |
| DB-UQ-L-BiometricDevice | Live table BiometricDevice has UNIQUE constraint or unique index | **PASS** | - |
| DB-UQ-L-DUP-EMAIL | No duplicate User.email values in data | **PASS** | CRITICAL |
| DB-UQ-L-DUP-EMPCODE | No duplicate Employee.empCode values | **PASS** | CRITICAL |
| DB-UQ-L-DUP-ATT | No duplicate Attendance (employeeId, calendar day) | **PASS** | HIGH |

### Indexes

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-IDX-S-EMP-USER | Employee.userId indexed/unique for auth join | **PASS** | - |
| DB-IDX-L-COUNT | Indexes exist on public schema | **PASS** | - |
| DB-IDX-LEAVE-TYPE | LeaveRequest.leaveTypeId has an index | **FAIL** | LOW |

### Data Integrity

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-INT-S-ENUMS | Business status fields use DB enums (not free String) | **FAIL** | MEDIUM |
| DB-ORPHAN-LEAVE | No orphan LeaveRequest rows (missing employee) | **PASS** | - |
| DB-ORPHAN-ATT | No orphan Attendance rows | **PASS** | - |
| DB-ORPHAN-EMP-USER | No Employee without User | **PASS** | HIGH |
| DB-INT-LEAVE-DATES | No LeaveRequest with toDate < fromDate | **PASS** | MEDIUM |
| DB-INT-NEG-SALARY | No negative Employee.basicSalary | **PASS** | MEDIUM |
| DB-INT-NEG-LEAVE-DAYS | No negative LeaveRequest.totalDays | **PASS** | MEDIUM |
| DB-INT-LEAVE-STATUS | LeaveRequest.status values are known set | **PASS** | MEDIUM |

### Multi-tenant

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-TENANT-S-001 | Core operational tables have companyId column for isolation | **FAIL** | HIGH |
| DB-TENANT-EMP-NO-CO | All employees linked to a user with companyId | **PASS** | HIGH |
| DB-TENANT-CROSS-DEPT | No employee assigned to another company's department | **PASS** | CRITICAL |
| DB-TENANT-CROSS-PAYSLIP | PayslipRequest.companyId matches employee company | **PASS** | CRITICAL |
| DB-TENANT-CROSS-PROFILE | ProfileChangeRequest.companyId matches employee company | **PASS** | CRITICAL |
| DB-TENANT-COMPANY-COUNT | At least one Company row exists | **PASS** | - |

### Migrations

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-MIG-001 | Prisma migrations directory exists (versioned migrations) | **FAIL** | HIGH |


### Destructive

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-UQ-D-EMAIL | Destructive test DB-UQ-D-EMAIL (insert/rollback) | **BLOCKED** | INFO |
| DB-UQ-D-EMPCODE | Destructive test DB-UQ-D-EMPCODE (insert/rollback) | **BLOCKED** | INFO |
| DB-UQ-D-DEVICE-SERIAL | Destructive test DB-UQ-D-DEVICE-SERIAL (insert/rollback) | **BLOCKED** | INFO |
| DB-UQ-D-ATTENDANCE | Destructive test DB-UQ-D-ATTENDANCE (insert/rollback) | **BLOCKED** | INFO |
| DB-FK-D-INVALID-EMP | Destructive test DB-FK-D-INVALID-EMP (insert/rollback) | **BLOCKED** | INFO |
| DB-TX-D-ROLLBACK | Destructive test DB-TX-D-ROLLBACK (insert/rollback) | **BLOCKED** | INFO |

### Security/Data

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-SEC-PASSWORD-HASH | User.password values look like bcrypt hashes | **PASS** | CRITICAL |

### Connectivity

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-CONN-001 | Database connection succeeds | **PASS** | - |

### Schema

| ID | Name | Status | Severity |
|----|------|--------|----------|
| DB-SCHEMA-001 | Prisma schema file exists and is non-empty | **PASS** | - |


## Bugs found


### BUG-DB-001: Prisma migrations directory exists (versioned migrations)

| Field | Value |
|-------|-------|
| **Test name** | DB-MIG-001 — Prisma migrations directory exists (versioned migrations) |
| **Expected result** | prisma/migrations with SQL history |
| **Actual result** | NO migrations dir — project uses db push only |
| **Severity** | HIGH |
| **Area** | Migrations |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | Adopt prisma migrate for reproducible environments; keep db push for prototypes only |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-MIG-001`


### BUG-DB-002: Business status fields use DB enums (not free String)

| Field | Value |
|-------|-------|
| **Test name** | DB-INT-S-ENUMS — Business status fields use DB enums (not free String) |
| **Expected result** | Prisma enum or CHECK constraint for LeaveRequest.status, Attendance.status, etc. |
| **Actual result** | Most status/role fields are String with comments only — invalid values can be stored |
| **Severity** | MEDIUM |
| **Area** | Data Integrity |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | Introduce Prisma enums or PostgreSQL CHECK constraints for status/role fields |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-INT-S-ENUMS`


### BUG-DB-003: Core operational tables have companyId column for isolation

| Field | Value |
|-------|-------|
| **Test name** | DB-TENANT-S-001 — Core operational tables have companyId column for isolation |
| **Expected result** | companyId on leave/attendance/payroll/expense/ticket/travel/employee |
| **Actual result** | Missing companyId on: LeaveRequest, Attendance, ExpenseClaim, Ticket, TravelRequest, PayrollRecord, PerformanceReview, HRLetter, Task, Employee |
| **Severity** | HIGH |
| **Area** | Multi-tenant |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | Tenant isolation relies on JOIN via Employee.user.companyId (application-layer), not row-level companyId |
| **Suggested fix** | Add companyId denormalized columns + RLS or mandatory scoped queries; document as app-enforced today |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-TENANT-S-001`


### BUG-DB-004: LeaveRequest declares onDelete behavior for employee

| Field | Value |
|-------|-------|
| **Test name** | DB-FK-S-LEAVE-CASCADE — LeaveRequest declares onDelete behavior for employee |
| **Expected result** | onDelete: Cascade or Restrict explicitly on LeaveRequest.employee |
| **Actual result** | LeaveRequest.employee relation has no onDelete — Prisma/DB default Restrict |
| **Severity** | MEDIUM |
| **Area** | Foreign Keys |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | Set explicit onDelete to match product policy (Restrict recommended) |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-FK-S-LEAVE-CASCADE`


### BUG-DB-005: Attendance declares onDelete behavior for employee

| Field | Value |
|-------|-------|
| **Test name** | DB-FK-S-ATTENDANCE-CASCADE — Attendance declares onDelete behavior for employee |
| **Expected result** | explicit onDelete on Attendance.employee |
| **Actual result** | No onDelete — default Restrict |
| **Severity** | MEDIUM |
| **Area** | Foreign Keys |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | See schema/API hardening recommendations |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-FK-S-ATTENDANCE-CASCADE`


### BUG-DB-006: PerformanceReview.reviewerId has FK to Employee/User

| Field | Value |
|-------|-------|
| **Test name** | DB-FK-S-REVIEWER — PerformanceReview.reviewerId has FK to Employee/User |
| **Expected result** | reviewerId FK relation |
| **Actual result** | reviewerId String with no relation — orphan reviewer IDs possible |
| **Severity** | MEDIUM |
| **Area** | Foreign Keys |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | See schema/API hardening recommendations |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-FK-S-REVIEWER`


### BUG-DB-007: LeaveRequest.leaveTypeId has an index

| Field | Value |
|-------|-------|
| **Test name** | DB-IDX-LEAVE-TYPE — LeaveRequest.leaveTypeId has an index |
| **Expected result** | index including leaveTypeId |
| **Actual result** | missing (FK exists: true) |
| **Severity** | LOW |
| **Area** | Indexes |
| **Relevant table/model** | see test id / evidence |
| **Evidence** | n/a |
| **Suggested fix** | Add @@index([leaveTypeId]) on LeaveRequest |

**Reproduction steps**
1. Inspect `prisma/schema.prisma` and/or run `npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts`
2. Observe failure for `DB-IDX-LEAVE-TYPE`


## Multi-tenant notes (verified from schema + read-only queries)

- Tenant scoping for many entities is **application-layer** via `Employee → User.companyId` (`viaEmployee` / `employeeTenantWhere`), not a `companyId` column on `LeaveRequest`, `Attendance`, `PayrollRecord`, `ExpenseClaim`, `Ticket`, `TravelRequest`, `Task`.
- Newer ESS tables (`PayslipRequest`, `ProfileChangeRequest`, `PhysicalAttendance`, `AttendanceRegularizationRequest`) **do** store `companyId`.
- DB-level Row Level Security (RLS) was **not** asserted as enabled in this audit (not defined in Prisma schema).
- Cross-company department / payslip / profile mismatch queries were executed read-only (see tenant tests above).

## Performance / index notes (static + live)

- Good coverage: attendance unique, payroll unique, company-scoped indexes on newer models.
- Gaps: free-string statuses prevent planner stats on enums; `LeaveRequest.leaveTypeId` index check recorded; `Employee.managerId` not a real FK (no index from FK).
- N+1 query analysis is deferred to API/performance phase (not DB constraint phase).

## Migration testing

| Test | Status | Notes |
|------|--------|-------|
| Fresh migrate | BLOCKED | No `prisma/migrations` history |
| Migrate from previous | BLOCKED | No versioned migrations |
| Rollback | BLOCKED | Not supported without migrate |
| Seed execution | NOT RUN in Phase 1 | Would mutate data — skipped on remote |
| db push consistency | INFORMATIONAL | Schema previously synced via `db push` |

## Destructive suite status

Blocked unless a dedicated `TEST_DATABASE_URL` points to a **non-remote** database.  
Local Supabase/Docker was not running (`dockerDesktopLinuxEngine` unavailable).

To enable destructive tests later:

```bash
# Start local Postgres or supabase, then:
set TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/worknest_test
npx prisma db push --skip-generate
npx ts-node --project tsconfig.seed.json TESTING/run-database-tests.ts
```

## Overall database QA status

**PASS WITH ISSUES**

---

## Raw result log

```
PASS    DB-SCHEMA-001 Prisma schema file exists and is non-empty
FAIL    DB-MIG-001 Prisma migrations directory exists (versioned migrations)
PASS    DB-TBL-S-Company Schema declares model Company
PASS    DB-TBL-S-User Schema declares model User
PASS    DB-TBL-S-Department Schema declares model Department
PASS    DB-TBL-S-Position Schema declares model Position
PASS    DB-TBL-S-Employee Schema declares model Employee
PASS    DB-TBL-S-EmergencyContact Schema declares model EmergencyContact
PASS    DB-TBL-S-EmployeeDocument Schema declares model EmployeeDocument
PASS    DB-TBL-S-LeaveType Schema declares model LeaveType
PASS    DB-TBL-S-LeaveRequest Schema declares model LeaveRequest
PASS    DB-TBL-S-Attendance Schema declares model Attendance
PASS    DB-TBL-S-AttendanceRegularizationRequest Schema declares model AttendanceRegularizationRequest
PASS    DB-TBL-S-PhysicalAttendance Schema declares model PhysicalAttendance
PASS    DB-TBL-S-BiometricDevice Schema declares model BiometricDevice
PASS    DB-TBL-S-BiometricPunch Schema declares model BiometricPunch
PASS    DB-TBL-S-AttendancePresenceSegment Schema declares model AttendancePresenceSegment
PASS    DB-TBL-S-PayrollRecord Schema declares model PayrollRecord
PASS    DB-TBL-S-PayslipRequest Schema declares model PayslipRequest
PASS    DB-TBL-S-ProfileChangeRequest Schema declares model ProfileChangeRequest
PASS    DB-TBL-S-JobPosting Schema declares model JobPosting
PASS    DB-TBL-S-OnboardingChecklist Schema declares model OnboardingChecklist
PASS    DB-TBL-S-Application Schema declares model Application
PASS    DB-TBL-S-Interview Schema declares model Interview
PASS    DB-TBL-S-PerformanceReview Schema declares model PerformanceReview
PASS    DB-TBL-S-TrainingCourse Schema declares model TrainingCourse
PASS    DB-TBL-S-EmployeeTraining Schema declares model EmployeeTraining
PASS    DB-TBL-S-ExpenseClaim Schema declares model ExpenseClaim
PASS    DB-TBL-S-Ticket Schema declares model Ticket
PASS    DB-TBL-S-TicketComment Schema declares model TicketComment
PASS    DB-TBL-S-TravelRequest Schema declares model TravelRequest
PASS    DB-TBL-S-HRLetter Schema declares model HRLetter
PASS    DB-TBL-S-ExitRecord Schema declares model ExitRecord
PASS    DB-TBL-S-Holiday Schema declares model Holiday
PASS    DB-TBL-S-ManpowerPlan Schema declares model ManpowerPlan
PASS    DB-TBL-S-NotificationPref Schema declares model NotificationPref
PASS    DB-TBL-S-Alert Schema declares model Alert
PASS    DB-TBL-S-Task Schema declares model Task
PASS    DB-TBL-S-TaskComment Schema declares model TaskComment
PASS    DB-TBL-S-TaskSubmission Schema declares model TaskSubmission
PASS    DB-TBL-S-LetterTemplate Schema declares model LetterTemplate
PASS    DB-TBL-S-CommunityChannel Schema declares model CommunityChannel
PASS    DB-TBL-S-CommunityChannelMember Schema declares model CommunityChannelMember
PASS    DB-TBL-S-CommunityMessage Schema declares model CommunityMessage
PASS    DB-TBL-S-DirectConversation Schema declares model DirectConversation
PASS    DB-TBL-S-DirectConversationMember Schema declares model DirectConversationMember
PASS    DB-TBL-S-DirectMessage Schema declares model DirectMessage
PASS    DB-UQ-S-USER-EMAIL User.email is @unique
PASS    DB-UQ-S-EMP-CODE Employee.empCode is @unique
PASS    DB-UQ-S-EMP-EMAIL Employee.email is @unique
PASS    DB-UQ-S-ATTENDANCE Attendance unique (employeeId, date)
PASS    DB-UQ-S-PHYSICAL PhysicalAttendance unique (employeeId, date)
PASS    DB-UQ-S-DEVICE BiometricDevice unique (companyId, serialNumber)
PASS    DB-UQ-S-PAYROLL PayrollRecord unique (employeeId, month, year)
PASS    DB-UQ-S-COMPANY-SLUG Company.slug is @unique
PASS    DB-PK-S-Company Company has String @id primary key
PASS    DB-PK-S-User User has String @id primary key
PASS    DB-PK-S-Department Department has String @id primary key
PASS    DB-PK-S-Position Position has String @id primary key
PASS    DB-PK-S-Employee Employee has String @id primary key
PASS    DB-PK-S-EmergencyContact EmergencyContact has String @id primary key
PASS    DB-PK-S-EmployeeDocument EmployeeDocument has String @id primary key
PASS    DB-PK-S-LeaveType LeaveType has String @id primary key
PASS    DB-PK-S-LeaveRequest LeaveRequest has String @id primary key
PASS    DB-PK-S-Attendance Attendance has String @id primary key
PASS    DB-PK-S-AttendanceRegularizationRequest AttendanceRegularizationRequest has String @id primary key
PASS    DB-PK-S-PhysicalAttendance PhysicalAttendance has String @id primary key
PASS    DB-PK-S-BiometricDevice BiometricDevice has String @id primary key
PASS    DB-PK-S-BiometricPunch BiometricPunch has String @id primary key
PASS    DB-PK-S-AttendancePresenceSegment AttendancePresenceSegment has String @id primary key
PASS    DB-PK-S-PayrollRecord PayrollRecord has String @id primary key
PASS    DB-PK-S-PayslipRequest PayslipRequest has String @id primary key
PASS    DB-PK-S-ProfileChangeRequest ProfileChangeRequest has String @id primary key
PASS    DB-PK-S-JobPosting JobPosting has String @id primary key
PASS    DB-PK-S-OnboardingChecklist OnboardingChecklist has String @id primary key
PASS    DB-PK-S-Application Application has String @id primary key
PASS    DB-PK-S-Interview Interview has String @id primary key
PASS    DB-PK-S-PerformanceReview PerformanceReview has String @id primary key
PASS    DB-PK-S-TrainingCourse TrainingCourse has String @id primary key
PASS    DB-PK-S-EmployeeTraining EmployeeTraining has String @id primary key
PASS    DB-PK-S-ExpenseClaim ExpenseClaim has String @id primary key
PASS    DB-PK-S-Ticket Ticket has String @id primary key
PASS    DB-PK-S-TicketComment TicketComment has String @id primary key
PASS    DB-PK-S-TravelRequest TravelRequest has String @id primary key
PASS    DB-PK-S-HRLetter HRLetter has String @id primary key
PASS    DB-PK-S-ExitRecord ExitRecord has String @id primary key
PASS    DB-PK-S-Holiday Holiday has String @id primary key
PASS    DB-PK-S-ManpowerPlan ManpowerPlan has String @id primary key
PASS    DB-PK-S-NotificationPref NotificationPref has String @id primary key
PASS    DB-PK-S-Alert Alert has String @id primary key
PASS    DB-PK-S-Task Task has String @id primary key
PASS    DB-PK-S-TaskComment TaskComment has String @id primary key
PASS    DB-PK-S-TaskSubmission TaskSubmission has String @id primary key
PASS    DB-PK-S-LetterTemplate LetterTemplate has String @id primary key
PASS    DB-PK-S-CommunityChannel CommunityChannel has String @id primary key
PASS    DB-PK-S-CommunityChannelMember CommunityChannelMember has String @id primary key
PASS    DB-PK-S-CommunityMessage CommunityMessage has String @id primary key
PASS    DB-PK-S-DirectConversation DirectConversation has String @id primary key
PASS    DB-PK-S-DirectConversationMember DirectConversationMember has String @id primary key
PASS    DB-PK-S-DirectMessage DirectMessage has String @id primary key
FAIL    DB-INT-S-ENUMS Business status fields use DB enums (not free String)
FAIL    DB-TENANT-S-001 Core operational tables have companyId column for isolation
FAIL    DB-FK-S-LEAVE-CASCADE LeaveRequest declares onDelete behavior for employee
FAIL    DB-FK-S-ATTENDANCE-CASCADE Attendance declares onDelete behavior for employee
PASS    DB-FK-S-MANAGER Employee.managerId has FK relation to Employee
FAIL    DB-FK-S-REVIEWER PerformanceReview.reviewerId has FK to Employee/User
PASS    DB-IDX-S-EMP-USER Employee.userId indexed/unique for auth join
PASS    DB-CONN-001 Database connection succeeds
PASS    DB-TBL-L-Company Live DB has table "Company"
PASS    DB-TBL-L-User Live DB has table "User"
PASS    DB-TBL-L-Department Live DB has table "Department"
PASS    DB-TBL-L-Position Live DB has table "Position"
PASS    DB-TBL-L-Employee Live DB has table "Employee"
PASS    DB-TBL-L-EmergencyContact Live DB has table "EmergencyContact"
PASS    DB-TBL-L-EmployeeDocument Live DB has table "EmployeeDocument"
PASS    DB-TBL-L-LeaveType Live DB has table "LeaveType"
PASS    DB-TBL-L-LeaveRequest Live DB has table "LeaveRequest"
PASS    DB-TBL-L-Attendance Live DB has table "Attendance"
PASS    DB-TBL-L-AttendanceRegularizationRequest Live DB has table "AttendanceRegularizationRequest"
PASS    DB-TBL-L-PhysicalAttendance Live DB has table "PhysicalAttendance"
PASS    DB-TBL-L-BiometricDevice Live DB has table "BiometricDevice"
PASS    DB-TBL-L-BiometricPunch Live DB has table "BiometricPunch"
PASS    DB-TBL-L-AttendancePresenceSegment Live DB has table "AttendancePresenceSegment"
PASS    DB-TBL-L-PayrollRecord Live DB has table "PayrollRecord"
PASS    DB-TBL-L-PayslipRequest Live DB has table "PayslipRequest"
PASS    DB-TBL-L-ProfileChangeRequest Live DB has table "ProfileChangeRequest"
PASS    DB-TBL-L-JobPosting Live DB has table "JobPosting"
PASS    DB-TBL-L-OnboardingChecklist Live DB has table "OnboardingChecklist"
PASS    DB-TBL-L-Application Live DB has table "Application"
PASS    DB-TBL-L-Interview Live DB has table "Interview"
PASS    DB-TBL-L-PerformanceReview Live DB has table "PerformanceReview"
PASS    DB-TBL-L-TrainingCourse Live DB has table "TrainingCourse"
PASS    DB-TBL-L-EmployeeTraining Live DB has table "EmployeeTraining"
PASS    DB-TBL-L-ExpenseClaim Live DB has table "ExpenseClaim"
PASS    DB-TBL-L-Ticket Live DB has table "Ticket"
PASS    DB-TBL-L-TicketComment Live DB has table "TicketComment"
PASS    DB-TBL-L-TravelRequest Live DB has table "TravelRequest"
PASS    DB-TBL-L-HRLetter Live DB has table "HRLetter"
PASS    DB-TBL-L-ExitRecord Live DB has table "ExitRecord"
PASS    DB-TBL-L-Holiday Live DB has table "Holiday"
PASS    DB-TBL-L-ManpowerPlan Live DB has table "ManpowerPlan"
PASS    DB-TBL-L-NotificationPref Live DB has table "NotificationPref"
PASS    DB-TBL-L-Alert Live DB has table "Alert"
PASS    DB-TBL-L-Task Live DB has table "Task"
PASS    DB-TBL-L-TaskComment Live DB has table "TaskComment"
PASS    DB-TBL-L-TaskSubmission Live DB has table "TaskSubmission"
PASS    DB-TBL-L-LetterTemplate Live DB has table "LetterTemplate"
PASS    DB-TBL-L-CommunityChannel Live DB has table "CommunityChannel"
PASS    DB-TBL-L-CommunityChannelMember Live DB has table "CommunityChannelMember"
PASS    DB-TBL-L-CommunityMessage Live DB has table "CommunityMessage"
PASS    DB-TBL-L-DirectConversation Live DB has table "DirectConversation"
PASS    DB-TBL-L-DirectConversationMember Live DB has table "DirectConversationMember"
PASS    DB-TBL-L-DirectMessage Live DB has table "DirectMessage"
PASS    DB-TBL-EXTRA No unexpected public tables (informational)
PASS    DB-PK-L-Company Live table Company has PRIMARY KEY
PASS    DB-PK-L-User Live table User has PRIMARY KEY
PASS    DB-PK-L-Department Live table Department has PRIMARY KEY
PASS    DB-PK-L-Position Live table Position has PRIMARY KEY
PASS    DB-PK-L-Employee Live table Employee has PRIMARY KEY
PASS    DB-PK-L-EmergencyContact Live table EmergencyContact has PRIMARY KEY
PASS    DB-PK-L-EmployeeDocument Live table EmployeeDocument has PRIMARY KEY
PASS    DB-PK-L-LeaveType Live table LeaveType has PRIMARY KEY
PASS    DB-PK-L-LeaveRequest Live table LeaveRequest has PRIMARY KEY
PASS    DB-PK-L-Attendance Live table Attendance has PRIMARY KEY
PASS    DB-PK-L-AttendanceRegularizationRequest Live table AttendanceRegularizationRequest has PRIMARY KEY
PASS    DB-PK-L-PhysicalAttendance Live table PhysicalAttendance has PRIMARY KEY
PASS    DB-PK-L-BiometricDevice Live table BiometricDevice has PRIMARY KEY
PASS    DB-PK-L-BiometricPunch Live table BiometricPunch has PRIMARY KEY
PASS    DB-PK-L-AttendancePresenceSegment Live table AttendancePresenceSegment has PRIMARY KEY
PASS    DB-PK-L-PayrollRecord Live table PayrollRecord has PRIMARY KEY
PASS    DB-PK-L-PayslipRequest Live table PayslipRequest has PRIMARY KEY
PASS    DB-PK-L-ProfileChangeRequest Live table ProfileChangeRequest has PRIMARY KEY
PASS    DB-PK-L-JobPosting Live table JobPosting has PRIMARY KEY
PASS    DB-PK-L-OnboardingChecklist Live table OnboardingChecklist has PRIMARY KEY
PASS    DB-PK-L-Application Live table Application has PRIMARY KEY
PASS    DB-PK-L-Interview Live table Interview has PRIMARY KEY
PASS    DB-PK-L-PerformanceReview Live table PerformanceReview has PRIMARY KEY
PASS    DB-PK-L-TrainingCourse Live table TrainingCourse has PRIMARY KEY
PASS    DB-PK-L-EmployeeTraining Live table EmployeeTraining has PRIMARY KEY
PASS    DB-PK-L-ExpenseClaim Live table ExpenseClaim has PRIMARY KEY
PASS    DB-PK-L-Ticket Live table Ticket has PRIMARY KEY
PASS    DB-PK-L-TicketComment Live table TicketComment has PRIMARY KEY
PASS    DB-PK-L-TravelRequest Live table TravelRequest has PRIMARY KEY
PASS    DB-PK-L-HRLetter Live table HRLetter has PRIMARY KEY
PASS    DB-PK-L-ExitRecord Live table ExitRecord has PRIMARY KEY
PASS    DB-PK-L-Holiday Live table Holiday has PRIMARY KEY
PASS    DB-PK-L-ManpowerPlan Live table ManpowerPlan has PRIMARY KEY
PASS    DB-PK-L-NotificationPref Live table NotificationPref has PRIMARY KEY
PASS    DB-PK-L-Alert Live table Alert has PRIMARY KEY
PASS    DB-PK-L-Task Live table Task has PRIMARY KEY
PASS    DB-PK-L-TaskComment Live table TaskComment has PRIMARY KEY
PASS    DB-PK-L-TaskSubmission Live table TaskSubmission has PRIMARY KEY
PASS    DB-PK-L-LetterTemplate Live table LetterTemplate has PRIMARY KEY
PASS    DB-PK-L-CommunityChannel Live table CommunityChannel has PRIMARY KEY
PASS    DB-PK-L-CommunityChannelMember Live table CommunityChannelMember has PRIMARY KEY
PASS    DB-PK-L-CommunityMessage Live table CommunityMessage has PRIMARY KEY
PASS    DB-PK-L-DirectConversation Live table DirectConversation has PRIMARY KEY
PASS    DB-PK-L-DirectConversationMember Live table DirectConversationMember has PRIMARY KEY
PASS    DB-PK-L-DirectMessage Live table DirectMessage has PRIMARY KEY
PASS    DB-UQ-L-User Live table User has UNIQUE constraint or unique index
PASS    DB-UQ-L-Employee Live table Employee has UNIQUE constraint or unique index
PASS    DB-UQ-L-Attendance Live table Attendance has UNIQUE constraint or unique index
PASS    DB-UQ-L-Company Live table Company has UNIQUE constraint or unique index
PASS    DB-UQ-L-BiometricDevice Live table BiometricDevice has UNIQUE constraint or unique index
PASS    DB-FK-L-COUNT Foreign keys exist in live database
PASS    DB-IDX-L-COUNT Indexes exist on public schema
PASS    DB-ORPHAN-LEAVE No orphan LeaveRequest rows (missing employee)
PASS    DB-ORPHAN-ATT No orphan Attendance rows
PASS    DB-ORPHAN-EMP-USER No Employee without User
PASS    DB-INT-LEAVE-DATES No LeaveRequest with toDate < fromDate
PASS    DB-INT-NEG-SALARY No negative Employee.basicSalary
PASS    DB-INT-NEG-LEAVE-DAYS No negative LeaveRequest.totalDays
PASS    DB-INT-LEAVE-STATUS LeaveRequest.status values are known set
PASS    DB-SEC-PASSWORD-HASH User.password values look like bcrypt hashes
PASS    DB-TENANT-EMP-NO-CO All employees linked to a user with companyId
PASS    DB-TENANT-CROSS-DEPT No employee assigned to another company's department
PASS    DB-TENANT-CROSS-PAYSLIP PayslipRequest.companyId matches employee company
PASS    DB-TENANT-CROSS-PROFILE ProfileChangeRequest.companyId matches employee company
PASS    DB-UQ-L-DUP-EMAIL No duplicate User.email values in data
PASS    DB-UQ-L-DUP-EMPCODE No duplicate Employee.empCode values
PASS    DB-UQ-L-DUP-ATT No duplicate Attendance (employeeId, calendar day)
FAIL    DB-IDX-LEAVE-TYPE LeaveRequest.leaveTypeId has an index
PASS    DB-TENANT-COMPANY-COUNT At least one Company row exists
BLOCKED DB-UQ-D-EMAIL Destructive test DB-UQ-D-EMAIL (insert/rollback)
BLOCKED DB-UQ-D-EMPCODE Destructive test DB-UQ-D-EMPCODE (insert/rollback)
BLOCKED DB-UQ-D-DEVICE-SERIAL Destructive test DB-UQ-D-DEVICE-SERIAL (insert/rollback)
BLOCKED DB-UQ-D-ATTENDANCE Destructive test DB-UQ-D-ATTENDANCE (insert/rollback)
BLOCKED DB-FK-D-INVALID-EMP Destructive test DB-FK-D-INVALID-EMP (insert/rollback)
BLOCKED DB-TX-D-ROLLBACK Destructive test DB-TX-D-ROLLBACK (insert/rollback)
```
