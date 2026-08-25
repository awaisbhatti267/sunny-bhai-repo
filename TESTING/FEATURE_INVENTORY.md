# FEATURE INVENTORY — Phase 2 (discovered from source)

## UI modules (App Router `/dashboard/*`)

| Feature | Primary path | Roles (from rbac/nav) |
|---------|--------------|------------------------|
| Dashboard | `/dashboard` | All |
| Employees | `/dashboard/employees` | HR, Recruiter, Dept Head, Finance |
| Attendance (web) | `/dashboard/attendance` | All |
| Physical attendance | `/dashboard/attendance/physical` | HR+ |
| Attendance fixes | `/dashboard/attendance/regularization` | All |
| Leave | `/dashboard/leave` | All |
| Payroll | `/dashboard/payroll` | Payroll roles |
| Payslip requests (HR) | `/dashboard/payroll/payslip-requests` | HR/Finance |
| My payslips | `/dashboard/my-payslips` | All |
| Performance | `/dashboard/performance` | Approvers + Employee |
| Training | `/dashboard/training` | All |
| Tasks | `/dashboard/tasks` | All |
| Expenses | `/dashboard/expense` | All |
| Travel | `/dashboard/travel` | All |
| Help desk | `/dashboard/helpdesk` | All |
| HR letters | `/dashboard/hr-letters` | HR |
| Separation | `/dashboard/separation` | HR |
| Community | `/dashboard/community` | All |
| Alerts | `/dashboard/alerts` | HR |
| Reports | `/dashboard/reports` | HR/Finance/Dept Head |
| Settings / My Profile | `/dashboard/settings` | All |
| Profile requests (HR) | `/dashboard/settings/profile-requests` | HR |
| Recruitment / Onboarding / Manpower | respective paths | HR/Recruiter |

## API surface

~90 `src/app/api/**/route.ts` handlers including auth, ESS CRUD, HR config, community, biometric, careers, upload, export, health.

## Phase 2 test status by feature (sampled)

| Feature | Happy path | Negative/RBAC | Notes |
|---------|------------|---------------|-------|
| Auth login | PASS | PASS (bad/empty) | |
| Unauth API | PASS | 401 | |
| Page RBAC | PASS | PASS | |
| Leave | PASS | PASS | |
| Leave balance | PASS | — | includes pending reserved fields |
| Attendance mark | PASS (HR future date) | 409 on leave day (phase10) | |
| Expense create | FAIL 400 | PASS invalid | needs `employeeId` in body |
| Travel create | FAIL 400 | — | needs `employeeId` |
| Ticket create | FAIL 400 | — | needs `employeeId` |
| Payslip request | PASS | — | |
| Profile change | PASS + DB apply | PASS duplicate pending | |
| Notifications bell API | PASS | — | |
| Employees GET list | 405 | — | POST-only route |
| Careers jobs | FAIL without `?company=` | — | required query |
| verify:phase5 | PASS | | |
| verify:phase6 | FAIL | | stale vs ESS settings |
| verify:phase10 | FAIL | | leave/attendance date conflict |
